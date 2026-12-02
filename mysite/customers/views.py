import re

from django.http import Http404
from django.db.models import Q

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Customers
from .serializers import CustomersSerializer


class CustomersListCreateAPIView(APIView):
    """
    GET: customer list.
    POST: create a customer.
    """

    def get(self, request, format=None):
        customers = Customers.objects.all().order_by("-created_at")

        search = request.query_params.get("search")
        if search:
            customers = customers.filter(
                Q(name__icontains=search)
                | Q(phone__icontains=search)
                | Q(email__icontains=search)
            )

        customer_status = request.query_params.get("status")
        if customer_status == "active":
            customers = customers.filter(is_active=True)
        elif customer_status == "inactive":
            customers = customers.filter(is_active=False)

        serializer = CustomersSerializer(customers, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request, format=None):
        data = request.data
        errors = {}

        name = data.get("name", "")
        phone = str(data.get("phone", ""))
        email = str(data.get("email", "")).strip()

        if not name.strip():
            errors["name"] = "Customer name cannot be empty."

        if not re.fullmatch(r"[6-9]\d{9}", phone):
            errors["phone"] = (
                "Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9."
            )
        elif Customers.objects.filter(phone=phone).exists():
            errors["phone"] = "This phone number is already registered."

        if email and not re.fullmatch(
            r"[A-Za-z0-9._%+-]+@gmail\.com",
            email,
            flags=re.IGNORECASE,
        ):
            errors["email"] = "Enter a valid Gmail address ending with @gmail.com."

        if errors:
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        serializer = CustomersSerializer(data=data)
        if serializer.is_valid():
            customer = serializer.save()
            return Response(
                CustomersSerializer(customer).data,
                status=status.HTTP_201_CREATED,
            )

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class CustomersDetailAPIView(APIView):
    """
    GET: one customer's details.
    POST: update that customer.
    """

    def get_object(self, pk):
        try:
            return Customers.objects.get(pk=pk)
        except Customers.DoesNotExist:
            raise Http404

    def get(self, request, pk, format=None):
        customer = self.get_object(pk)
        serializer = CustomersSerializer(customer)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request, pk, format=None):
        customer = self.get_object(pk)
        data = request.data
        errors = {}

        name = data.get("name")
        phone = data.get("phone")
        email = data.get("email")

        if name is not None and not name.strip():
            errors["name"] = "Customer name cannot be empty."

        if phone is not None:
            phone = str(phone)

            if not re.fullmatch(r"[6-9]\d{9}", phone):
                errors["phone"] = (
                    "Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9."
                )
            elif Customers.objects.filter(phone=phone).exclude(pk=customer.pk).exists():
                errors["phone"] = "This phone number is already registered."

        if email is not None:
            email = str(email).strip()

            if email and not re.fullmatch(
                r"[A-Za-z0-9._%+-]+@gmail\.com",
                email,
                flags=re.IGNORECASE,
            ):
                errors["email"] = "Enter a valid Gmail address ending with @gmail.com."

        if errors:
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        serializer = CustomersSerializer(
            customer,
            data=data,
            partial=True,
        )

        if serializer.is_valid():
            customer = serializer.save()
            return Response(
                CustomersSerializer(customer).data,
                status=status.HTTP_200_OK,
            )

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class CustomersDeleteAPIView(APIView):
    """
    POST: delete the customer whose ID is in the URL.
    """

    def post(self, request, pk, format=None):
        try:
            customer = Customers.objects.get(pk=pk)
        except Customers.DoesNotExist:
            raise Http404

        customer.delete()
        return Response(
            {"detail": "Customer deleted successfully."},
            status=status.HTTP_200_OK,
        )