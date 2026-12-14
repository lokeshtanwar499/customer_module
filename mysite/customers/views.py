import re
from django.http import Http404
from django.db.models import Q
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Customers, Product, Order, OrderItem
from .serializers import CustomersSerializer, ProductSerializer, OrderSerializer
from io import BytesIO
import xlsxwriter
from django.http import Http404, HttpResponse
from decimal import Decimal, InvalidOperation
from django.db import transaction




class ProductListCreateAPIView(APIView):
    """
    GET: product list; optional search and status filters.
    POST: create a product after validating its data.
    """

    def get(self, request, format=None):
        products = Product.objects.all().order_by("name")

        search = request.query_params.get("search")
        if search:
            products = products.filter(
                Q(name__icontains=search) |
                Q(code__icontains=search)
            )

        product_status = request.query_params.get("status")
        if product_status == "active":
            products = products.filter(is_active=True)
        elif product_status == "inactive":
            products = products.filter(is_active=False)

        serializer = ProductSerializer(products, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request, format=None):
        data = request.data.copy()
        errors = {}

        name = str(data.get("name", "")).strip()
        code = str(data.get("code", "")).strip()
        gst_type = str(data.get("gst_type", "exclusive")).strip().lower()

        if not name:
            errors["name"] = "Product name cannot be empty."

        if not code:
            errors["code"] = "Product code cannot be empty."
        elif Product.objects.filter(code__iexact=code).exists():
            errors["code"] = "This product code is already registered."

        try:
            price = Decimal(str(data.get("price", "")))
            if not price.is_finite() or price < 0:
                errors["price"] = "Price must be a valid non-negative number."
        except (InvalidOperation, TypeError, ValueError):
            errors["price"] = "Enter a valid product price."

        try:
            gst_rate = Decimal(str(data.get("gst_rate", 0)))
            if not gst_rate.is_finite() or gst_rate < 0 or gst_rate > 100:
                errors["gst_rate"] = "GST rate must be between 0 and 100."
        except (InvalidOperation, TypeError, ValueError):
            errors["gst_rate"] = "Enter a valid GST rate."

        if gst_type not in ("exclusive", "inclusive"):
            errors["gst_type"] = "GST type must be exclusive or inclusive."

        if errors:
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        data["name"] = name
        data["code"] = code
        data["gst_type"] = gst_type

        serializer = ProductSerializer(data=data)
        if serializer.is_valid():
            product = serializer.save()
            return Response(
                ProductSerializer(product).data,
                status=status.HTTP_201_CREATED,
            )

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST,
        )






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


class OrderCreateAPIView(APIView):
    """
    POST: Create an order with a customer and product items.
    """

    def post(self, request, format=None):
        data = request.data
        errors = {}

        customer_id = data.get("customer")
        items_data = data.get("items", [])
        discount_amount = data.get("discount_amount", 0)
        discount_note = str(data.get("discount_note", "")).strip()

        try:
            customer = Customers.objects.get(pk=customer_id, is_active=True)
        except (Customers.DoesNotExist, TypeError, ValueError):
            return Response(
                {"customer": "Select a valid active customer."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not isinstance(items_data, list) or not items_data:
            return Response(
                {"items": "Add at least one product to the order."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            discount_amount = Decimal(str(discount_amount))
            if not discount_amount.is_finite() or discount_amount < 0:
                errors["discount_amount"] = "Discount must be zero or greater."
        except (InvalidOperation, TypeError, ValueError):
            errors["discount_amount"] = "Enter a valid discount amount."
            discount_amount = Decimal("0")

        order_items = []
        subtotal = Decimal("0.00")
        gst_total = Decimal("0.00")
        total_before_discount = Decimal("0.00")

        for index, item_data in enumerate(items_data):
            try:
                product_id = item_data.get("product")
                quantity = int(item_data.get("quantity", 0))
                product = Product.objects.get(pk=product_id, is_active=True)

                if quantity < 1:
                    raise ValueError

            except (Product.DoesNotExist, TypeError, ValueError, AttributeError):
                errors[f"items[{index}]"] = (
                    "Select a valid active product and quantity of at least 1."
                )
                continue

            price = product.price
            rate = product.gst_rate
            gross_or_base = price * quantity

            if product.gst_type == "inclusive":
                line_gst = (
                    gross_or_base * rate / (Decimal("100") + rate)
                    if rate
                    else Decimal("0")
                )
                line_total = gross_or_base
                line_subtotal = gross_or_base - line_gst
            else:
                line_subtotal = gross_or_base
                line_gst = gross_or_base * rate / Decimal("100")
                line_total = line_subtotal + line_gst

            line_gst = line_gst.quantize(Decimal("0.01"))
            line_subtotal = line_subtotal.quantize(Decimal("0.01"))
            line_total = line_total.quantize(Decimal("0.01"))

            subtotal += line_subtotal
            gst_total += line_gst
            total_before_discount += line_total

            order_items.append({
                "product": product,
                "quantity": quantity,
                "unit_price": price,
                "gst_rate": rate,
                "gst_type": product.gst_type,
                "gst_amount": line_gst,
                "line_total": line_total,
            })

        if discount_amount > total_before_discount:
            errors["discount_amount"] = "Discount cannot exceed the order total."

        if discount_amount > 0 and not discount_note:
            errors["discount_note"] = "Add a note explaining the discount."

        if errors:
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        discount_amount = discount_amount.quantize(Decimal("0.01"))
        final_total = (total_before_discount - discount_amount).quantize(
            Decimal("0.01")
        )

        with transaction.atomic():
            order = Order.objects.create(
                customer=customer,
                subtotal=subtotal.quantize(Decimal("0.01")),
                gst_total=gst_total.quantize(Decimal("0.01")),
                discount_amount=discount_amount,
                discount_note=discount_note,
                total_amount=final_total,
            )

            for item in order_items:
                OrderItem.objects.create(order=order, **item)

        return Response(
            OrderSerializer(order).data,
            status=status.HTTP_201_CREATED,
        )    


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