$(function () {
  function updateOrder(payload, select) {
    return axios
      .post("/admin/order/update", payload)
      .then((response) => {
        if (!response.data?.data) throw new Error("No data");
        window.location.reload();
      })
      .catch((error) => {
        console.log(error);
        alert("Order update failed. 주문 상태 변경에 실패했습니다.");
        if (select) $(select).val($(select).data("current"));
      });
  }

  $(".admin-confirm-deposit").on("click", function () {
    const $btn = $(this);
    const message =
      `Confirm that ${$btn.data("total")} arrived for ${$btn.data("code")}` +
      ($btn.data("depositor") ? ` from “${$btn.data("depositor")}”` : "") +
      "?\n입금이 확인되었나요?";
    if (!confirm(message)) return;
    $btn.prop("disabled", true);
    updateOrder({ orderId: $btn.data("id"), paymentStatus: "PAID" }).finally(
      () => $btn.prop("disabled", false),
    );
  });

  $(".admin-payment-status").on("change", function () {
    const paymentStatus = $(this).val();
    if (
      paymentStatus === "CANCELLED" &&
      !confirm("Cancel this order and return its stock? 주문을 취소할까요?")
    ) {
      $(this).val($(this).data("current"));
      return;
    }
    updateOrder({ orderId: $(this).data("id"), paymentStatus }, this);
  });

  $(".admin-order-status").on("change", function () {
    const orderStatus = $(this).val();
    if (
      orderStatus === "DELETE" &&
      !confirm("Cancel this order and return its stock? 주문을 취소할까요?")
    ) {
      $(this).val($(this).data("current"));
      return;
    }
    updateOrder({ orderId: $(this).data("id"), orderStatus }, this);
  });
});
