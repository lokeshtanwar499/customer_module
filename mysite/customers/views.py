import re

from django.http import Http404
from django.db.models import Q

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Customers
from .serializers import CustomersSerializer
from io import BytesIO
import xlsxwriter
from django.http import Http404, HttpResponse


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


class CustomersExportAPIView(APIView):
    def get(self, request, format=None):
        customers = list(Customers.objects.all().order_by("-created_at"))

        output = BytesIO()
        workbook = xlsxwriter.Workbook(output, {"in_memory": True})
        worksheet = workbook.add_worksheet("Customers")

        # Excel formatting
        title_format = workbook.add_format({
            "align": "center",
            "bold": True,
            "font_color": "blue",
            "font_size": 16,
        })
        header_format = workbook.add_format({
            "bold": True,
            "font_color": "black",
        })
        total_format = workbook.add_format({"bold": True})

        # Report title at the top
        worksheet.set_column("A:I", 18)
        worksheet.merge_range("A1:I1", "Customer Report", title_format)

        # Column headings
        headers = [
            "ID", "Name", "Phone", "Email",
            "Gender", "Date of Birth", "Active", "Created At", "Notes",
        ]

        for column, header in enumerate(headers):
            worksheet.write(1, column, header, header_format)

        # Customer data starts below the headings
        for row, customer in enumerate(customers, start=2):
            worksheet.write(row, 0, customer.id)
            worksheet.write(row, 1, customer.name)
            worksheet.write(row, 2, customer.phone)
            worksheet.write(row, 3, customer.email or "")
            worksheet.write(row, 4, customer.gender or "")
            worksheet.write(row, 5, str(customer.date_of_birth or ""))
            worksheet.write(row, 6, "Yes" if customer.is_active else "No")
            worksheet.write(row, 7, str(customer.created_at))
            worksheet.write(row, 8, customer.notes or "")

        # Bold total customer count
        total_row = len(customers) + 2
        worksheet.write(total_row, 0, "Total Customers", total_format)
        worksheet.write(total_row, 1, len(customers), total_format)

        # Set readable column widths
        worksheet.set_column("A:A", 8)
        worksheet.set_column("B:C", 18)
        worksheet.set_column("D:D", 28)
        worksheet.set_column("E:G", 16)
        worksheet.set_column("H:H", 24)
        worksheet.set_column("I:I", 30)

        workbook.close()
        output.seek(0)

        response = HttpResponse(
            output.getvalue(),
            content_type=(
                "application/vnd.openxmlformats-officedocument."
                "spreadsheetml.sheet"
            ),
        )
        response["Content-Disposition"] = (
            'attachment; filename="customers.xlsx"'
        )
        return response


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