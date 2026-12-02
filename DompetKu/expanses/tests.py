from datetime import date, timedelta

from django.test import TestCase
from django.urls import reverse
from django.utils import timezone

from .models import Expense, Income


class DashboardViewTests(TestCase):
    def setUp(self):
        self.today = timezone.localdate()
        self.url = reverse("expanses:dashboard")

    def test_dashboard_loads_empty(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "DompetKu")
        self.assertEqual(response.context["today_total"], 0)
        self.assertEqual(response.context["period_total"], 0)

    def test_dashboard_summary_and_category_breakdown(self):
        Expense.objects.create(
            title="Makan Siang",
            amount=25000,
            category=Expense.Category.MAKANAN,
            date=self.today,
        )
        Expense.objects.create(
            title="Print Tugas",
            amount=15000,
            category=Expense.Category.KULIAH,
            date=self.today,
        )

        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.context["today_total"], 40000)
        self.assertEqual(response.context["today_count"], 2)
        self.assertEqual(response.context["period_total"], 40000)
        self.assertEqual(response.context["top_category"]["code"], Expense.Category.MAKANAN)
        self.assertEqual(response.context["top_category"]["percentage"], 62.5)

    def test_create_expense_with_formatted_rupiah(self):
        response = self.client.post(
            reverse("expanses:expense_create"),
            {
                "title": "Bensin Motor",
                "amount": "35.000",
                "category": Expense.Category.TRANSPORTASI,
                "date": self.today.strftime("%Y-%m-%d"),
                "note": "Pertalite full tank",
                "period": self.today.strftime("%Y-%m"),
            },
            follow=True,
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Expense.objects.count(), 1)
        exp = Expense.objects.first()
        self.assertEqual(exp.amount, 35000)
        self.assertEqual(exp.title, "Bensin Motor")

    def test_update_and_delete_expense(self):
        exp = Expense.objects.create(
            title="Kopi",
            amount=18000,
            category=Expense.Category.MAKANAN,
            date=self.today,
        )

        update_resp = self.client.post(
            reverse("expanses:expense_update", args=[exp.pk]),
            {
                "title": "Kopi Susu",
                "amount": "22.000",
                "category": Expense.Category.HIBURAN,
                "date": self.today.strftime("%Y-%m-%d"),
                "note": "Bareng teman",
                "period": self.today.strftime("%Y-%m"),
            },
            follow=True,
        )
        self.assertEqual(update_resp.status_code, 200)
        exp.refresh_from_db()
        self.assertEqual(exp.title, "Kopi Susu")
        self.assertEqual(exp.amount, 22000)
        self.assertEqual(exp.category, Expense.Category.HIBURAN)

        delete_resp = self.client.post(
            reverse("expanses:expense_delete", args=[exp.pk]),
            {"period": self.today.strftime("%Y-%m")},
            follow=True,
        )
        self.assertEqual(delete_resp.status_code, 200)
        self.assertEqual(Expense.objects.count(), 0)

    def test_period_all_time_filter(self):
        old_date = date(2025, 1, 15)
        Expense.objects.create(
            title="Buku Lama",
            amount=50000,
            category=Expense.Category.KULIAH,
            date=old_date,
        )
        Expense.objects.create(
            title="Sarapan",
            amount=12000,
            category=Expense.Category.MAKANAN,
            date=self.today - timedelta(days=1) if self.today.day > 1 else self.today,
        )

        all_resp = self.client.get(f"{self.url}?period=all")
        self.assertEqual(all_resp.status_code, 200)
        self.assertEqual(all_resp.context["period_total"], 62000)
        self.assertEqual(all_resp.context["period_count"], 2)

    def test_wallet_balance_decreases_automatically_on_expense(self):
        # 1. Input uang saku mingguan Rp 250.000
        resp_in = self.client.post(
            reverse("expanses:income_create"),
            {
                "title": "Uang Saku Mingguan",
                "amount": "250.000",
                "date": self.today.strftime("%Y-%m-%d"),
                "note": "Minggu pertama",
                "period": self.today.strftime("%Y-%m"),
            },
            follow=True,
        )
        self.assertEqual(resp_in.status_code, 200)
        self.assertEqual(resp_in.context["current_balance"], 250000)
        self.assertEqual(resp_in.context["balance_remaining_pct"], 100.0)

        # 2. Catat pengeluaran Rp 35.000 -> saldo otomatis berkurang jadi Rp 215.000
        resp_exp = self.client.post(
            reverse("expanses:expense_create"),
            {
                "title": "Makan + Es Teh",
                "amount": "35.000",
                "category": Expense.Category.MAKANAN,
                "date": self.today.strftime("%Y-%m-%d"),
                "period": self.today.strftime("%Y-%m"),
            },
            follow=True,
        )
        self.assertEqual(resp_exp.status_code, 200)
        self.assertEqual(resp_exp.context["current_balance"], 215000)
        self.assertEqual(resp_exp.context["balance_remaining_pct"], 86.0)
        self.assertContains(resp_exp, "Rp 215.000")

        # 3. Atur saldo langsung ke Rp 180.000, lalu pengeluaran Rp 20.000 -> jadi Rp 160.000
        resp_adj = self.client.post(
            reverse("expanses:balance_adjust"),
            {
                "target_balance": "180.000",
                "note": "Cek dompet fisik",
                "period": self.today.strftime("%Y-%m"),
            },
            follow=True,
        )
        self.assertEqual(resp_adj.status_code, 200)
        self.assertEqual(resp_adj.context["current_balance"], 180000)

        Expense.objects.create(
            title="Parkir & Jajan",
            amount=20000,
            category=Expense.Category.TRANSPORTASI,
            date=self.today,
        )
        resp_after = self.client.get(self.url)
        self.assertEqual(resp_after.context["current_balance"], 160000)
        history_types = {item["entry_type"] for item in resp_after.context["wallet_history"]}
        self.assertEqual(history_types, {"income", "expense"})
        self.assertEqual(resp_after.context["wallet_history_count"], 4)

    def test_income_delete_updates_balance(self):
        inc = Income.objects.create(
            title="Tambahan",
            amount=100000,
            date=self.today,
        )
        resp = self.client.post(
            reverse("expanses:income_delete", args=[inc.pk]),
            {"period": self.today.strftime("%Y-%m")},
            follow=True,
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(Income.objects.count(), 0)
        self.assertEqual(resp.context["current_balance"], 0)

