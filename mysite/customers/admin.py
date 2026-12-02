from django.contrib import admin
from .models import Customers


@admin.register(Customers)
class CustomersAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "phone", "email", "gender", "is_active")
    search_fields = ("name", "phone", "email")
    list_filter = ("is_active", "gender")