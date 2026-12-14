from django.urls import path

from .views import (
    CustomersListCreateAPIView,
    CustomersDetailAPIView,
    CustomersDeleteAPIView,
    CustomersExportAPIView,
    ProductListCreateAPIView,
    OrderCreateAPIView,
)

urlpatterns = [
    path("products/", ProductListCreateAPIView.as_view(), name="product-list-create"),
    path("", CustomersListCreateAPIView.as_view(), name="customer-list-create"),
    path("<int:pk>/", CustomersDetailAPIView.as_view(), name="customer-detail"),
    path("delete/<int:pk>/", CustomersDeleteAPIView.as_view(), name="customer-delete"),
    path("export/", CustomersExportAPIView.as_view(), name="customers-export"),
    path("orders/", OrderCreateAPIView.as_view(), name="order-create"),
    
]