from django.db import models

# Create your models here.
from django.core.validators import MinValueValidator
from django.db import models

from .utils import format_rupiah


class Expense(models.Model):
    """Satu catatan pengeluaran harian."""

    class Category(models.TextChoices):
        MAKANAN = "makanan", "Makanan"
        TRANSPORTASI = "transportasi", "Transportasi"
        KULIAH = "kuliah", "Kuliah"
        HIBURAN = "hiburan", "Hiburan"
        LAINNYA = "lainnya", "Lainnya"

    title = models.CharField(
        "Nama pengeluaran",
        max_length=150,
        help_text="Contoh: Makan Siang, Bensin",
    )
    amount = models.BigIntegerField(
        "Nominal (Rp)",
        validators=[MinValueValidator(1, message="Nominal harus lebih dari 0.")],
    )
    category = models.CharField(
        "Kategori",
        max_length=20,
        choices=Category.choices,
        default=Category.LAINNYA,
    )
    date = models.DateField("Tanggal transaksi")
    note = models.TextField("Catatan", blank=True, null=True)

    class Meta:
        verbose_name = "Pengeluaran"
        verbose_name_plural = "Pengeluaran"
        ordering = ["-date", "-id"]
        indexes = [
            models.Index(fields=["date"]),
            models.Index(fields=["category"]),
        ]

    def __str__(self) -> str:
        return f"{self.title} - {self.amount_rupiah}"

    @property
    def amount_rupiah(self) -> str:
        return format_rupiah(self.amount)