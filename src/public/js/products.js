console.log("Products frontend javascript file");

$(function () {
  // Toggle new laptop form
  $("#add-btn").on("click", () => {
    $("#laptop-form").slideDown(400);
    $("#add-btn").css("display", "none");
  });

  $("#cancel-btn").on("click", () => {
    $("#laptop-form").slideUp(300);
    $("#add-btn").css("display", "flex");
  });

  // Update laptop status
  $(".new-product-status")
    .each(function () {
      $(this).data("current", $(this).val());
    })
    .on("change", async function (e) {
    const id = e.target.id;
    const select = $(`#${id}`);
    const laptopStatus = select.val();
    if (
      laptopStatus === "DELETE" &&
      !confirm("Delete this laptop? It disappears from the shop. You can restore it from the Deleted tab.\n이 노트북을 삭제할까요? 쇼핑몰에서 사라지며, '삭제됨' 탭에서 되돌릴 수 있습니다.")
    ) {
      select.val(select.data("current"));
      return;
    }

    try {
      const response = await axios.post(`/admin/item/update`, {
        _id: id,
        laptopStatus: laptopStatus,
      });
      const result = response.data;
      if (result.data) {
        select.data("current", laptopStatus).blur();
      } else {
        select.val(select.data("current"));
        alert("Laptop update failed!");
      }
    } catch (error) {
      console.log(error);
      select.val(select.data("current"));
      alert("Laptop update failed!");
    }
  });
});

function validateForm() {
  const laptopName = $(".laptop-name").val(),
    laptopPrice = $(".laptop-price").val(),
    laptopLeftCount = $(".laptop-left-count").val(),
    laptopCpu = $(".laptop-cpu").val(),
    laptopDisplaySize = $(".laptop-display-size").val();

  if (
    laptopName === "" ||
    laptopPrice === "" ||
    laptopLeftCount === "" ||
    laptopCpu === "" ||
    laptopDisplaySize === ""
  ) {
    alert("Please insert all required inputs!");
    return false;
  }
}

function previewFileHandler(input, order) {
  const imgClassName = input.className;
  const file = $(`.${imgClassName}`).get(0).files[0];

  const fileType = file["type"];
  const validImageType = ["image/jpg", "image/jpeg", "image/png"];

  if (!validImageType.includes(fileType)) {
    alert("Please insert only jpeg, jpg and png!");
  } else {
    if (!file) return false;
    const reader = new FileReader();
    reader.onload = function () {
      $(`#image-section-${order}`).attr("src", reader.result);
      $(`.upload-box:eq(${order - 1}) .upload-icon`).hide();
    };
    reader.readAsDataURL(file);
  }
}
