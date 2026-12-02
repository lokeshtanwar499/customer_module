from django.urls import path

from .views import (
    CustomersListCreateAPIView,
    CustomersDetailAPIView,
    CustomersDeleteAPIView,
)

urlpatterns = [
    path("", CustomersListCreateAPIView.as_view(), name="customer-list-create"),
    path("<int:pk>/", CustomersDetailAPIView.as_view(), name="customer-detail"),
    path("delete/<int:pk>/", CustomersDeleteAPIView.as_view(), name="customer-delete"),
    
]