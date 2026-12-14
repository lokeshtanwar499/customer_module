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
    

class Product(models.Model):
    GST_TYPES = [
        ("exclusive", "Exclusive"),
        ("inclusive", "Inclusive"),
    ]    

    name = models.CharField(max_length=150)
    code = models.CharField(max_length=50, unique=True)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    gst_rate = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    gst_type = models.CharField(
        max_length=10,
        choices=GST_TYPES,
        default="exclusive",
    )    
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name 



class Order(models.Model):
    customer = models.ForeignKey(
        Customers,
        on_delete=models.PROTECT,
        related_name="orders",
    )
    subtotal = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    gst_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    discount_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
    )
    discount_note = models.TextField(blank=True)
    total_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Order #{self.id} - {self.customer.name}"


class OrderItem(models.Model):
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="items",
    )
    product = models.ForeignKey(
        Product,
        on_delete=models.PROTECT,
        related_name="order_items",
    )
    quantity = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    gst_rate = models.DecimalField(max_digits=5, decimal_places=2)
    gst_type = models.CharField(
        max_length=10,
        choices=Product.GST_TYPES,
    )
    gst_amount = models.DecimalField(max_digits=14, decimal_places=2)
    line_total = models.DecimalField(max_digits=14, decimal_places=2)

    def __str__(self):
        return f"{self.product.name} × {self.quantity}"    