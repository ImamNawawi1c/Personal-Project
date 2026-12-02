from django.urls import path

from . import views

app_name = "expanses"

urlpatterns = [
    path("", views.dashboard, name="dashboard"),
    path("tambah/", views.expense_create, name="expense_create"),
    path("ubah/<int:pk>/", views.expense_update, name="expense_update"),
    path("hapus/<int:pk>/", views.expense_delete, name="expense_delete"),
    path("saldo/tambah/", views.income_create, name="income_create"),
    path("saldo/atur/", views.balance_adjust, name="balance_adjust"),
    path("saldo/hapus/<int:pk>/", views.income_delete, name="income_delete"),
]
