from django.db import models

# Create your models here.

class Customers(models.Model):
    name = models.CharField(max_length=100)
    # last_name=models.CharField(max_length=100)
    phone = models.CharField(max_length=100, unique=True)
    email = models.EmailField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    notes = models.TextField(blank=True)
    date_of_birth = models.DateField(null=True, blank=True)
    gender = models.CharField(
    max_length=20,
    choices=[
        ("male", "Male"),
        ("female", "Female"),
        ("other", "Other"),
    ],
    blank=True,
)


    def __str__(self):
        return self.name
    