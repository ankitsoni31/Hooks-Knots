function escapeHtml(value: unknown): string {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatInr(amount: unknown): string {
    return Number(amount || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

function renderEmailShell(title: string, bodyHtml: string): string {
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)}</title>
    <style>
        body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #f6f6f6; margin: 0; padding: 0; -webkit-font-smoothing: antialiased; }
        .container { max-width: 600px; margin: 32px auto; background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.06); }
        .header { background-color: #1F2937; padding: 28px 24px; text-align: center; }
        .header h1 { margin: 0; color: #ffffff; font-size: 24px; letter-spacing: 0.5px; }
        .header h1 span { color: #C89B3C; }
        .content { padding: 32px 28px; color: #333333; }
        .content h2 { font-size: 22px; margin-top: 0; margin-bottom: 16px; color: #1F2937; }
        .content p { font-size: 15px; line-height: 1.6; margin-bottom: 16px; color: #5A5A5A; }
        .status-pill { display: inline-block; padding: 6px 14px; border-radius: 999px; font-size: 12px; font-weight: 700; letter-spacing: 0.4px; text-transform: uppercase; margin-bottom: 20px; }
        .status-pending { background-color: #FEF3C7; color: #92400E; }
        .status-verified { background-color: #DCFCE7; color: #166534; }
        .status-rejected { background-color: #FEE2E2; color: #991B1B; }
        .order-details { background-color: #F8F6F2; border-radius: 8px; padding: 20px; margin: 24px 0; border: 1px solid #EAE2D6; }
        .order-details h3 { font-size: 16px; margin-top: 0; margin-bottom: 14px; color: #1F2937; border-bottom: 1px solid #DCCFC0; padding-bottom: 8px; }
        .item-table { width: 100%; border-collapse: collapse; font-size: 14px; color: #4B5563; }
        .item-table td { padding: 8px 0; border-bottom: 1px solid #EAE2D6; }
        .item-table tr:last-child td { border-bottom: none; }
        .totals { margin-top: 14px; padding-top: 12px; border-top: 2px solid #DCCFC0; font-size: 14px; color: #4B5563; }
        .total-table { width: 100%; border-collapse: collapse; }
        .total-table td { padding: 4px 0; }
        .grand-total td { font-size: 17px; font-weight: 700; color: #1F2937; padding-top: 8px; }
        .info-box { background-color: #F9FAFB; border-left: 4px solid #C89B3C; padding: 14px 16px; border-radius: 6px; margin: 20px 0; font-size: 14px; color: #374151; }
        .reason-box { background-color: #FEF2F2; border-left: 4px solid #DC2626; padding: 14px 16px; border-radius: 6px; margin: 20px 0; font-size: 14px; color: #7F1D1D; }
        .footer { background-color: #F9F9F9; padding: 20px; text-align: center; border-top: 1px solid #EEEEEE; }
        .footer p { font-size: 12px; color: #999999; margin: 4px 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Hooks <span>&amp;</span> Knots</h1>
        </div>
        <div class="content">
            ${bodyHtml}
            <p style="margin-top: 24px;">Best Regards,<br><strong>Hooks &amp; Knots Team</strong></p>
        </div>
        <div class="footer">
            <p>&copy; ${new Date().getFullYear()} Hooks &amp; Knots. Crafted with soul.</p>
        </div>
    </div>
</body>
</html>
`;
}

function formatCustomizationsText(raw: unknown): string {
    if (!raw) return '';
    let parsed: Record<string, any> | null = null;
    if (typeof raw === 'string') {
        try {
            parsed = JSON.parse(raw);
        } catch {
            return raw;
        }
    } else if (typeof raw === 'object') {
        parsed = raw as Record<string, any>;
    }
    if (!parsed) return '';
    const parts: string[] = [];
    if (parsed.yarn_color) parts.push(`Color: ${parsed.yarn_color}`);
    if (parsed.pattern) parts.push(`Pattern: ${parsed.pattern}`);
    if (parsed.wrapping_style) parts.push(`Wrap: ${parsed.wrapping_style}`);
    if (parsed.gift_note) parts.push(`Note: "${parsed.gift_note}"`);
    return parts.join(' • ');
}

function renderItemsAndTotals(order: any): string {
    const itemsHtml = (order.items || [])
        .map((item: any) => {
            const customText = formatCustomizationsText(item.customizations);
            const customLine = customText
                ? `<div style="font-size:12px;color:#6B7280;margin-top:2px;">${escapeHtml(customText)}</div>`
                : '';
            return `
            <tr>
                <td>
                    <div>${escapeHtml(item.product_name)} &times; ${Number(item.quantity)}</div>
                    ${customLine}
                </td>
                <td style="text-align: right; white-space: nowrap; vertical-align: top;">&#8377;${formatInr(item.total_price)}</td>
            </tr>
        `;
        })
        .join('');

    const discountRow =
        Number(order.discount) > 0
            ? `<tr><td>Coupon Discount</td><td style="text-align: right; color: #166534;">-&#8377;${formatInr(order.discount)}</td></tr>`
            : '';

    const shippingLabel = Number(order.shipping) > 0 ? `&#8377;${formatInr(order.shipping)}` : 'Free';

    return `
        <div class="order-details">
            <h3>Order Summary &mdash; ${escapeHtml(order.order_number)}</h3>
            <table class="item-table">
                <tbody>
                    ${itemsHtml}
                </tbody>
            </table>
            <div class="totals">
                <table class="total-table">
                    <tbody>
                        <tr><td>Subtotal</td><td style="text-align: right;">&#8377;${formatInr(order.subtotal)}</td></tr>
                        ${discountRow}
                        <tr><td>Shipping</td><td style="text-align: right;">${shippingLabel}</td></tr>
                        <tr class="grand-total"><td>Final Payable Amount</td><td style="text-align: right;">&#8377;${formatInr(order.total)}</td></tr>
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

function renderShippingAddress(order: any): string {
    return `
        <div class="info-box">
            <strong>Delivery Address</strong><br>
            ${escapeHtml(order.shipping_name || `${order.first_name || ''} ${order.last_name || ''}`.trim())}<br>
            ${order.shipping_phone ? `Phone: ${escapeHtml(order.shipping_phone)}<br>` : ''}
            ${escapeHtml(order.shipping_address)}<br>
            ${escapeHtml(order.shipping_city)}, ${escapeHtml(order.shipping_state)} ${escapeHtml(order.shipping_pincode)}<br>
            ${escapeHtml(order.shipping_country)}
        </div>
    `;
}

export const generateOtpEmailHtml = (name: string, otp: string) =>
    renderEmailShell(
        'Verify Your Email',
        `
        <h2>Verify Your Email</h2>
        <p>Hi ${escapeHtml(name)},</p>
        <p>Thank you for creating an account with Hooks &amp; Knots! To complete your registration, please enter the following 6-digit verification code:</p>
        <div style="background-color:#F8F6F2;border:2px dashed #C89B3C;border-radius:8px;padding:20px;text-align:center;margin:24px 0;">
            <p style="font-size:34px;font-weight:bold;color:#1F2937;letter-spacing:10px;margin:0;">${escapeHtml(otp)}</p>
        </div>
        <p style="font-size:14px;color:#DC2626;"><strong>Important:</strong> This code is valid for <strong>10 minutes</strong>. Do not share this code with anyone.</p>
        <p>If you didn't request this registration, you can safely ignore this email.</p>
        `
    );

export const generateOrderSubmittedEmailHtml = (order: any, payment?: any) =>
    renderEmailShell(
        `Order Received — ${order.order_number}`,
        `
        <span class="status-pill status-pending">Awaiting Payment Verification</span>
        <h2>We've Received Your Order &amp; Payment Proof</h2>
        <p>Hi ${escapeHtml(order.first_name)},</p>
        <p>Thank you for placing order <strong>${escapeHtml(order.order_number)}</strong> with Hooks &amp; Knots. We have received your UPI payment screenshot and our team is currently reviewing it.</p>
        <div class="info-box">
            <strong>Payment Method:</strong> UPI<br>
            <strong>Payment Status:</strong> Awaiting verification<br>
            ${payment?.upi_transaction_id ? `<strong>UPI Reference ID:</strong> ${escapeHtml(payment.upi_transaction_id)}<br>` : ''}
            <strong>Note:</strong> Your order is currently pending and will be confirmed once we manually verify the payment in our bank/UPI statement.
        </div>
        ${renderItemsAndTotals(order)}
        ${renderShippingAddress(order)}
        <p>You will receive a confirmation email as soon as your payment is verified.</p>
        `
    );

export const generatePaymentVerifiedEmailHtml = (order: any, payment?: any) =>
    renderEmailShell(
        `Payment Confirmed — ${order.order_number}`,
        `
        <span class="status-pill status-verified">Payment Verified &amp; Order Confirmed</span>
        <h2>Your Payment Is Verified!</h2>
        <p>Hi ${escapeHtml(order.first_name)},</p>
        <p>Great news! We have manually verified your payment of <strong>&#8377;${formatInr(payment?.amount ?? order.total)}</strong> for order <strong>${escapeHtml(order.order_number)}</strong>. Your order is now <strong>CONFIRMED</strong> and we will begin preparing your handmade pieces.</p>
        <div class="info-box">
            <strong>Order Number:</strong> ${escapeHtml(order.order_number)}<br>
            <strong>Verified Amount:</strong> &#8377;${formatInr(payment?.amount ?? order.total)}<br>
            <strong>Payment Method:</strong> UPI (Manual Verification)<br>
            ${payment?.upi_transaction_id ? `<strong>UPI Reference ID:</strong> ${escapeHtml(payment.upi_transaction_id)}` : ''}
        </div>
        ${renderItemsAndTotals(order)}
        ${renderShippingAddress(order)}
        <p>Thank you for supporting our small handmade crochet studio!</p>
        `
    );

export const generatePaymentRejectedEmailHtml = (
    order: any,
    rejectionReason: string,
    supportInfo?: { email?: string; phone?: string }
) => {
    const contactLines: string[] = [];
    if (supportInfo?.email) contactLines.push(`Email: ${escapeHtml(supportInfo.email)}`);
    if (supportInfo?.phone) contactLines.push(`Phone/WhatsApp: ${escapeHtml(supportInfo.phone)}`);
    const contactText =
        contactLines.length > 0
            ? `<p>If you believe this was a mistake or need assistance, please reach out to us (${contactLines.join(' | ')}).</p>`
            : `<p>If you believe this was a mistake or need assistance, please reply to this email with your order number <strong>${escapeHtml(order.order_number)}</strong>.</p>`;

    return renderEmailShell(
        `Payment Verification Issue — ${order.order_number}`,
        `
        <span class="status-pill status-rejected">Payment Proof Rejected</span>
        <h2>Action Required for Order ${escapeHtml(order.order_number)}</h2>
        <p>Hi ${escapeHtml(order.first_name)},</p>
        <p>We could not verify the payment proof submitted for your order <strong>${escapeHtml(order.order_number)}</strong> (Payable Amount: <strong>&#8377;${formatInr(order.total)}</strong>). Your order remains unconfirmed.</p>
        <div class="reason-box">
            <strong>Reason:</strong><br>
            ${escapeHtml(rejectionReason)}
        </div>
        <div class="info-box">
            <strong>How to Resubmit Payment Proof:</strong><br>
            1. Sign in to your Hooks &amp; Knots account.<br>
            2. Open <strong>Profile &rarr; My Orders</strong> and locate order <strong>${escapeHtml(order.order_number)}</strong>.<br>
            3. Click <strong>Resubmit Payment Proof</strong> and upload a clear screenshot showing the exact amount (&#8377;${formatInr(order.total)}) and UPI reference ID.
        </div>
        ${contactText}
        `
    );
};

export const generateOwnerPaymentSubmittedEmailHtml = (
    order: any,
    payment?: any,
    adminDashboardUrl = 'http://localhost:5174'
) => {
    const reviewUrl = `${adminDashboardUrl.replace(/\/+$/, '')}/payments`;
    const customerName = `${order.first_name || ''} ${order.last_name || ''}`.trim() || order.shipping_name || 'Customer';

    return renderEmailShell(
        `New UPI Payment Proof — ${order.order_number}`,
        `
        <span class="status-pill status-pending">Action Required: Verify UPI Proof</span>
        <h2>New Payment Proof Uploaded</h2>
        <p>A customer has submitted a UPI payment screenshot for order <strong>${escapeHtml(order.order_number)}</strong> and is awaiting manual verification.</p>
        <div class="info-box">
            <strong>Order Number:</strong> ${escapeHtml(order.order_number)}<br>
            <strong>Amount Submitted:</strong> &#8377;${formatInr(payment?.amount ?? order.total)}<br>
            <strong>Customer:</strong> ${escapeHtml(customerName)} (${escapeHtml(order.email)})<br>
            ${order.phone || order.shipping_phone ? `<strong>Phone:</strong> ${escapeHtml(order.phone || order.shipping_phone)}<br>` : ''}
            <strong>UPI Reference / UTR:</strong> ${escapeHtml(payment?.upi_transaction_id || 'Not provided')}
        </div>
        ${renderItemsAndTotals(order)}
        ${renderShippingAddress(order)}
        <p style="margin-top: 20px;">
            <a href="${escapeHtml(reviewUrl)}" style="display:inline-block;padding:12px 22px;background-color:#1F2937;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;">
                Review Proof in Admin Dashboard
            </a>
        </p>
        `
    );
};

export const generateBackInStockEmailHtml = (
    product: { name: string; slug: string; price: number | string; discount_price?: number | string | null },
    customerName?: string | null,
    storeUrl = 'http://localhost:5173'
) => {
    const productLink = `${storeUrl.replace(/\/+$/, '')}/product/${encodeURIComponent(product.slug)}`;
    const activePrice = Number(product.discount_price) > 0 ? Number(product.discount_price) : Number(product.price);

    return renderEmailShell(
        `${product.name} Is Back in Stock!`,
        `
        <span class="status-pill status-verified">Back in Stock Alert</span>
        <h2>Your Saved Crochet Piece Is Back!</h2>
        <p>Hi ${escapeHtml(customerName || 'Friend')},</p>
        <p>Good news from our studio! <strong>${escapeHtml(product.name)}</strong> is handmade in small batches and has just been restocked.</p>
        <div class="info-box">
            <strong>Product:</strong> ${escapeHtml(product.name)}<br>
            <strong>Price:</strong> &#8377;${formatInr(activePrice)}
        </div>
        <p style="margin-top: 20px;">
            <a href="${escapeHtml(productLink)}" style="display:inline-block;padding:12px 22px;background-color:#C89B3C;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;">
                Shop ${escapeHtml(product.name)} Now
            </a>
        </p>
        `
    );
};

export const generateBulkInquiryOwnerEmailHtml = (
    inquiry: {
        name: string;
        email: string;
        phone: string;
        occasion?: string | null;
        product_interest?: string | null;
        estimated_quantity: number;
        budget_range?: string | null;
        needed_by_date?: string | null;
        notes: string;
    },
    adminDashboardUrl = 'http://localhost:5174'
) => {
    const adminUrl = `${adminDashboardUrl.replace(/\/+$/, '')}/inquiries`;
    return renderEmailShell(
        `New Custom / Bulk Inquiry — ${inquiry.name}`,
        `
        <span class="status-pill status-pending">New Bulk / Custom Order Inquiry</span>
        <h2>Custom Order Request Received</h2>
        <div class="info-box">
            <strong>Name:</strong> ${escapeHtml(inquiry.name)}<br>
            <strong>Email:</strong> ${escapeHtml(inquiry.email)}<br>
            <strong>Phone / WhatsApp:</strong> ${escapeHtml(inquiry.phone)}<br>
            <strong>Occasion:</strong> ${escapeHtml(inquiry.occasion || 'Not specified')}<br>
            <strong>Interested In:</strong> ${escapeHtml(inquiry.product_interest || 'Custom Crochet Set')}<br>
            <strong>Estimated Qty:</strong> ${Number(inquiry.estimated_quantity)}<br>
            <strong>Budget Range:</strong> ${escapeHtml(inquiry.budget_range || 'Flexible')}<br>
            <strong>Target Date:</strong> ${escapeHtml(inquiry.needed_by_date || 'Flexible')}
        </div>
        <div class="order-details">
            <h3>Customer Notes</h3>
            <p style="margin:0;white-space:pre-wrap;">${escapeHtml(inquiry.notes)}</p>
        </div>
        <p style="margin-top: 20px;">
            <a href="${escapeHtml(adminUrl)}" style="display:inline-block;padding:12px 22px;background-color:#1F2937;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;">
                View in Admin Inquiries
            </a>
        </p>
        `
    );
};
