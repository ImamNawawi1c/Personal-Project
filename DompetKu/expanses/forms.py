import re
from django import forms
from django.utils import timezone

from .models import Expense, Income


class RupiahIntegerField(forms.IntegerField):
    """IntegerField yang menerima input berformat Rupiah seperti '15.000' atau 'Rp 15.000'."""

    def to_python(self, value):
        if isinstance(value, str):
            cleaned = re.sub(r"[Rr][Pp]\.?|\s|\.|,", "", value.strip())
            value = cleaned
        return super().to_python(value)


class ExpenseForm(forms.ModelForm):
    amount = RupiahIntegerField(
        label="Nominal (Rp)",
        min_value=1,
        error_messages={
            "required": "Nominal wajib diisi.",
            "invalid": "Masukkan angka nominal yang valid.",
            "min_value": "Nominal harus lebih dari 0.",
        },
        widget=forms.TextInput(
            attrs={
                "inputmode": "numeric",
                "placeholder": "Contoh: 25.000",
                "autocomplete": "off",
            }
        ),
    )

    class Meta:
        model = Expense
        fields = ["title", "amount", "category", "date", "note"]
        widgets = {
            "title": forms.TextInput(
                attrs={
                    "placeholder": "Contoh: Makan siang warteg, Bensin motor",
                    "autocomplete": "off",
                }
            ),
            "date": forms.DateInput(
                format="%Y-%m-%d",
                attrs={"type": "date"},
            ),
            "note": forms.Textarea(
                attrs={
                    "rows": 3,
                    "placeholder": "Tambahkan catatan singkat (opsional)...",
                }
            ),
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if not self.instance.pk and not self.is_bound:
            self.initial.setdefault("date", timezone.localdate().strftime("%Y-%m-%d"))
            self.initial.setdefault("category", Expense.Category.MAKANAN)


class IncomeForm(forms.ModelForm):
    amount = RupiahIntegerField(
        label="Nominal Uang Masuk (Rp)",
        min_value=1,
        error_messages={
            "required": "Nominal uang wajib diisi.",
            "invalid": "Masukkan angka nominal yang valid.",
            "min_value": "Nominal uang masuk harus lebih dari 0.",
        },
        widget=forms.TextInput(
            attrs={
                "inputmode": "numeric",
                "placeholder": "Contoh: 250.000",
                "autocomplete": "off",
            }
        ),
    )

    class Meta:
        model = Income
        fields = ["title", "amount", "date", "note"]
        widgets = {
            "title": forms.TextInput(
                attrs={
                    "placeholder": "Contoh: Uang Saku Mingguan, Transfer Orang Tua",
                    "autocomplete": "off",
                }
            ),
            "date": forms.DateInput(
                format="%Y-%m-%d",
                attrs={"type": "date"},
            ),
            "note": forms.Textarea(
                attrs={
                    "rows": 2,
                    "placeholder": "Catatan tambahan (opsional)...",
                }
            ),
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if not self.instance.pk and not self.is_bound:
            self.initial.setdefault("title", "Uang Saku Mingguan")
            self.initial.setdefault("date", timezone.localdate().strftime("%Y-%m-%d"))


class BalanceAdjustForm(forms.Form):
    target_balance = RupiahIntegerField(
        label="Uang Saya Sekarang (Rp)",
        min_value=0,
        error_messages={
            "required": "Nominal saldo sekarang wajib diisi.",
            "invalid": "Masukkan angka saldo yang valid.",
            "min_value": "Saldo tidak boleh kurang dari 0.",
        },
    )
    note = forms.CharField(required=False, max_length=250)

