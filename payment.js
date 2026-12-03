// =====================================
// SHOPZONE PAYSTACK PAYMENT INTEGRATION
// =====================================

const PAYMENT_API_URL =
    "https://shopzone-sojz.onrender.com/api/payments";

const CUSTOMER_TOKEN_KEY = "shopzone-customer-token";


// =====================================
// HTML ELEMENTS
// =====================================

const paymentCheckoutForm =
    document.getElementById("checkout-form");

const paymentCheckoutSection =
    document.getElementById("checkout-section");

let paymentConfirmationSection =
    document.getElementById("confirmation-section");

let paymentOrderNumber =
    document.getElementById("confirmation-order-number");

let paymentConfirmationMessage =
    document.getElementById("confirmation-message");

const paymentSubmitButton =
    paymentCheckoutForm
        ? paymentCheckoutForm.querySelector('button[type="submit"]')
        : null;


// =====================================
// CREATE CONFIRMATION AREA IF MISSING
// =====================================

function ensurePaymentConfirmationUI() {

    if (!paymentConfirmationSection) {

        paymentConfirmationSection =
            document.createElement("section");

        paymentConfirmationSection.id =
            "confirmation-section";

        paymentConfirmationSection.className =
            "payment-confirmation";

        paymentConfirmationSection.hidden = true;

        paymentConfirmationSection.style.cssText = `
            max-width: 700px;
            margin: 50px auto;
            padding: 35px 25px;
            background: #ffffff;
            border-radius: 12px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.1);
            text-align: center;
        `;

        document.body.appendChild(
            paymentConfirmationSection
        );

    }

    if (!paymentOrderNumber) {

        paymentOrderNumber =
            document.createElement("h2");

        paymentOrderNumber.id =
            "confirmation-order-number";

        paymentConfirmationSection.appendChild(
            paymentOrderNumber
        );

    }

    if (!paymentConfirmationMessage) {

        paymentConfirmationMessage =
            document.createElement("p");

        paymentConfirmationMessage.id =
            "confirmation-message";

        paymentConfirmationSection.appendChild(
            paymentConfirmationMessage
        );

    }

    return paymentConfirmationSection;

}


// =====================================
// PAYMENT HELPER: DISPLAY MESSAGE
// =====================================

function showPaymentMessage(message, type = "error") {

    let messageElement =
        document.getElementById("payment-message");

    if (!messageElement) {

        messageElement =
            document.createElement("p");

        messageElement.id = "payment-message";

        messageElement.setAttribute("role", "alert");

        if (paymentCheckoutForm && paymentSubmitButton) {

            paymentCheckoutForm.insertBefore(
                messageElement,
                paymentSubmitButton
            );

        } else if (paymentCheckoutForm) {

            paymentCheckoutForm.appendChild(
                messageElement
            );

        } else {

            document.body.appendChild(
                messageElement
            );

        }

    }

    messageElement.textContent = message;

    messageElement.className =
        type === "success"
            ? "coupon-success"
            : "coupon-error";

}


// =====================================
// PAYMENT HELPER: FORMAT NAIRA
// =====================================

function paymentFormatNaira(amount) {

    return `₦${Number(amount || 0).toLocaleString("en-NG")}`;

}


// =====================================
// PAYMENT HELPER: GET CART
// =====================================

function getPaymentCart() {

    try {

        const savedCart = JSON.parse(
            localStorage.getItem("shopzone-cart")
        );

        if (!Array.isArray(savedCart)) {
            return [];
        }

        return savedCart.filter(item =>
            item.id &&
            Number.isInteger(item.quantity) &&
            item.quantity >= 1 &&
            item.quantity <= 99
        );

    } catch (error) {

        console.error("Unable to read ShopZone cart:", error);

        return [];

    }

}


// =====================================
// PAYMENT HELPER: GET CUSTOMER DETAILS
// =====================================

function getPaymentCustomerDetails() {

    const name =
        document.getElementById("customer-name");

    const email =
        document.getElementById("customer-email");

    const phone =
        document.getElementById("customer-phone");

    const address =
        document.getElementById("delivery-address");

    return {

        customerName: name ? name.value.trim() : "",

        customerEmail: email ? email.value.trim() : "",

        customerPhone: phone ? phone.value.trim() : "",

        deliveryAddress: address ? address.value.trim() : ""

    };

}


// =====================================
// PAYMENT HELPER: GET APPLIED COUPON
// =====================================

function getPaymentCouponCode() {

    const couponMessage =
        document.getElementById("coupon-message");

    const couponInput =
        document.getElementById("coupon-code");

    if (
        couponMessage &&
        couponInput &&
        couponMessage.classList.contains("coupon-success")
    ) {

        return couponInput.value.trim().toUpperCase();

    }

    return "";

}


// =====================================
// INITIALIZE PAYSTACK PAYMENT
// =====================================

async function initializeShopZonePayment() {

    if (!paymentCheckoutForm) {

        console.error(
            "ShopZone checkout form was not found."
        );

        return;

    }

    const cart = getPaymentCart();

    if (cart.length === 0) {

        showPaymentMessage(
            "Your cart is empty. Please add products before checkout."
        );

        return;

    }

    const customer = getPaymentCustomerDetails();

    if (
        !customer.customerName ||
        !customer.customerEmail ||
        !customer.customerPhone ||
        !customer.deliveryAddress
    ) {

        showPaymentMessage(
            "Please complete all checkout fields."
        );

        return;

    }

    const couponCode = getPaymentCouponCode();

    const requestData = {

        customerName: customer.customerName,

        customerEmail: customer.customerEmail,

        customerPhone: customer.customerPhone,

        deliveryAddress: customer.deliveryAddress,

        couponCode,

        items: cart.map(item => ({

            productId: item.id,

            quantity: item.quantity

        }))

    };


    // GET LOGGED-IN CUSTOMER TOKEN

    const customerToken =
        localStorage.getItem(CUSTOMER_TOKEN_KEY);


    // PREPARE REQUEST HEADERS

    const requestHeaders = {
        "Content-Type": "application/json"
    };

    if (customerToken) {

        requestHeaders.Authorization =
            `Bearer ${customerToken}`;

    }


    if (paymentSubmitButton) {

        paymentSubmitButton.disabled = true;

        paymentSubmitButton.textContent =
            "Connecting to Paystack...";

    }

    showPaymentMessage(
        "Preparing your secure payment. Please wait...",
        "success"
    );

    try {

        const response = await fetch(
            `${PAYMENT_API_URL}/initialize`,
            {

                method: "POST",

                headers: requestHeaders,

                body: JSON.stringify(requestData)

            }
        );

        const data = await response.json();

        if (
            !response.ok ||
            !data.success ||
            !data.authorizationUrl ||
            !data.reference
        ) {

            throw new Error(
                data.message ||
                "Unable to initialize your payment."
            );

        }

        localStorage.setItem(
            "shopzone-pending-payment",
            JSON.stringify({

                reference: data.reference,

                customerEmail: customer.customerEmail,

                startedAt: new Date().toISOString()

            })
        );

        window.location.href =
            data.authorizationUrl;

    } catch (error) {

        console.error(
            "ShopZone payment initialization error:",
            error
        );

        showPaymentMessage(
            error.message ||
            "Payment could not be initialized. Please try again."
        );

        if (paymentSubmitButton) {

            paymentSubmitButton.disabled = false;

            paymentSubmitButton.textContent = "Pay Now";

        }

    }

}


// =====================================
// CAPTURE CHECKOUT SUBMISSION
// =====================================

if (paymentCheckoutForm) {

    paymentCheckoutForm.addEventListener(
        "submit",

        function(event) {

            event.preventDefault();

            event.stopImmediatePropagation();

            initializeShopZonePayment();

        },

        true
    );

}


// =====================================
// CLEAN PAYMENT CALLBACK FROM URL
// =====================================

function cleanPaymentCallbackURL() {

    const cleanURL =
        window.location.pathname +
        window.location.hash;

    window.history.replaceState(
        {},
        document.title,
        cleanURL
    );

}


// =====================================
// VERIFY PAYSTACK PAYMENT
// =====================================

async function verifyShopZonePayment(reference) {

    ensurePaymentConfirmationUI();

    if (paymentCheckoutSection) {
        paymentCheckoutSection.hidden = true;
    }

    paymentConfirmationSection.hidden = false;

    paymentOrderNumber.textContent =
        "Verifying payment...";

    paymentConfirmationMessage.textContent =
        "Please wait while ShopZone securely verifies your payment with Paystack. Do not close this page.";

    paymentConfirmationSection.scrollIntoView({
        behavior: "smooth"
    });

    try {

        const response = await fetch(
            `${PAYMENT_API_URL}/verify`,
            {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    reference
                })

            }
        );

        const data = await response.json();

        if (
            !response.ok ||
            !data.success ||
            !data.order
        ) {

            throw new Error(
                data.message ||
                "Payment verification was unsuccessful."
            );

        }

        const order = data.order;


        // SAVE ORDER TO LOCAL HISTORY

        let orderHistory = [];

        try {

            const savedHistory = JSON.parse(
                localStorage.getItem("shopzone-orders")
            );

            if (Array.isArray(savedHistory)) {
                orderHistory = savedHistory;
            }

        } catch (error) {

            orderHistory = [];

        }

        const alreadySaved = orderHistory.some(
            item =>
                item.orderNumber === order.orderNumber
        );

        if (!alreadySaved) {

            orderHistory.unshift({

                orderNumber: order.orderNumber,

                date:
                    order.date ||
                    order.createdAt ||
                    new Date().toISOString(),

                items: order.items,

                subtotal: order.subtotal,

                couponCode: order.couponCode || "",

                discountAmount: order.discountAmount || 0,

                total: order.total

            });

        }

        localStorage.setItem(
            "shopzone-orders",
            JSON.stringify(orderHistory)
        );


        // CLEAR CART AFTER VERIFIED PAYMENT

        localStorage.setItem(
            "shopzone-cart",
            JSON.stringify([])
        );

        localStorage.removeItem(
            "shopzone-pending-payment"
        );


        // DISPLAY SUCCESSFUL ORDER

        paymentOrderNumber.textContent =
            `Order Number: ${order.orderNumber}`;

        let message =
            `Thank you, ${order.customerName}! Your payment of ${paymentFormatNaira(order.total)} was successfully verified.`;

        if (Number(order.discountAmount) > 0) {

            message +=
                ` You saved ${paymentFormatNaira(order.discountAmount)} using promo code ${order.couponCode}.`;

        }

        message +=
            " Your order has been created successfully. ShopZone will process your order shortly.";

        paymentConfirmationMessage.textContent =
            message;


        // UPDATE CART DISPLAY

        const cartItemsElement =
            document.getElementById("cart-items");

        const cartCountElement =
            document.getElementById("cart-count");

        const cartTotalElement =
            document.getElementById("cart-total");

        const checkoutButton =
            document.getElementById("checkout-button");

        if (cartItemsElement) {

            cartItemsElement.innerHTML =
                "<p>Your cart is empty.</p>";

        }

        if (cartCountElement) {

            cartCountElement.textContent = "0";

        }

        if (cartTotalElement) {

            cartTotalElement.textContent = "₦0";

        }

        if (checkoutButton) {

            checkoutButton.hidden = true;

        }


        // RESET CHECKOUT FORM

        if (paymentCheckoutForm) {

            paymentCheckoutForm.reset();

        }


        // RESET COUPON

        const couponMessage =
            document.getElementById("coupon-message");

        const couponCodeInput =
            document.getElementById("coupon-code");

        if (couponMessage) {

            couponMessage.textContent = "";

            couponMessage.className = "";

        }

        if (couponCodeInput) {

            couponCodeInput.value = "";

        }


        // UPDATE ORDER HISTORY DISPLAY

        const historyList =
            document.getElementById("order-history-list");

        if (historyList) {

            historyList.innerHTML = "";

            orderHistory.forEach(savedOrder => {

                const historyCard =
                    document.createElement("div");

                historyCard.className = "order-card";

                const orderDate = new Date(
                    savedOrder.date || Date.now()
                );

                historyCard.textContent =
                    `Order ${savedOrder.orderNumber} | ${orderDate.toLocaleString("en-NG")} | Total: ${paymentFormatNaira(savedOrder.total)}`;

                historyList.appendChild(
                    historyCard
                );

            });

        }

        paymentConfirmationSection.scrollIntoView({
            behavior: "smooth"
        });

    } catch (error) {

        console.error(
            "ShopZone payment verification error:",
            error
        );

        paymentOrderNumber.textContent =
            "Payment verification pending";

        paymentConfirmationMessage.textContent =
            error.message +
            " Your cart has not been cleared. Please do not pay again immediately. Contact ShopZone support if you have already been charged.";

        if (paymentCheckoutSection) {
            paymentCheckoutSection.hidden = false;
        }

        paymentConfirmationSection.scrollIntoView({
            behavior: "smooth"
        });

    }

}


// =====================================
// HANDLE PAYSTACK CALLBACK
// =====================================

async function handleShopZonePaymentCallback() {

    const urlParams = new URLSearchParams(
        window.location.search
    );

    const paymentStatus =
        urlParams.get("payment");

    if (paymentStatus !== "callback") {
        return;
    }

    const reference =
        urlParams.get("reference") ||
        urlParams.get("trxref");

    if (!reference) {

        ensurePaymentConfirmationUI();

        if (paymentCheckoutSection) {
            paymentCheckoutSection.hidden = true;
        }

        paymentConfirmationSection.hidden = false;

        paymentOrderNumber.textContent =
            "Payment reference missing";

        paymentConfirmationMessage.textContent =
            "We could not find your payment reference. Please contact ShopZone support before attempting another payment.";

        cleanPaymentCallbackURL();

        return;

    }

    // SAVE REFERENCE BEFORE CLEANING URL

    localStorage.setItem(
        "shopzone-pending-payment",
        JSON.stringify({

            reference,

            startedAt: new Date().toISOString()

        })
    );

    cleanPaymentCallbackURL();

    await verifyShopZonePayment(reference);

}


// =====================================
// START PAYMENT CALLBACK CHECK
// =====================================

handleShopZonePaymentCallback();