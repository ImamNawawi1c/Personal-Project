from django.contrib import admin

from .models import Expense, Income

admin.site.site_header = "DompetKu Admin"
admin.site.site_title = "DompetKu Admin"
admin.site.index_title = "Kelola Pengeluaran Harian"


@admin.register(Expense)
class ExpenseAdmin(admin.ModelAdmin):
    list_display = ("title", "amount_rupiah", "category", "date")
    list_filter = ("category", "date")
    search_fields = ("title", "note")
    date_hierarchy = "date"
    ordering = ("-date", "-id")
    list_per_page = 25

    @admin.display(description="Nominal", ordering="amount")
    def amount_rupiah(self, obj):
        return obj.amount_rupiah


@admin.register(Income)
class IncomeAdmin(admin.ModelAdmin):
    list_display = ("title", "amount_rupiah", "kind", "date")
    list_filter = ("kind", "date")
    search_fields = ("title", "note")
    date_hierarchy = "date"
    ordering = ("-date", "-id")
    list_per_page = 25

    @admin.display(description="Nominal", ordering="amount")
    def amount_rupiah(self, obj):
        return obj.amount_rupiah
