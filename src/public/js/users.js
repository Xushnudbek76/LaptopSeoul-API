// Admin users: change a customer's status (list and detail pages).
$(function () {
  function changeStatus(id, nick, memberStatus) {
    return axios.post("/admin/user/update", { _id: id, memberStatus: memberStatus }).then(function (response) {
      if (!response.data || !response.data.data) throw new Error("No data");
    });
  }

  function confirmText(nick, status) {
    if (status === "BLOCK") return "Block " + nick + "? They are signed out and can't log in.\n" + nick + " 회원을 차단할까요? 즉시 로그아웃되고 로그인할 수 없습니다.";
    if (status === "DELETE") return "Mark " + nick + " as deleted? They can't log in.\n" + nick + " 회원을 탈퇴 처리할까요? 로그인할 수 없게 됩니다.";
    return "Restore " + nick + " to active?\n" + nick + " 회원을 정상으로 되돌릴까요?";
  }

  $(".member-status").on("change", function () {
    const $select = $(this);
    const status = $select.val();
    if (!confirm(confirmText($select.data("nick"), status))) {
      $select.val($select.data("current"));
      return;
    }
    changeStatus($select.data("id"), $select.data("nick"), status)
      .then(function () {
        $select.data("current", status).blur();
      })
      .catch(function (error) {
        console.log(error);
        alert("User update failed · 회원 상태 변경에 실패했습니다.");
        $select.val($select.data("current"));
      });
  });

  $(".member-status-button").on("click", function () {
    const $btn = $(this);
    const status = $btn.data("next");
    if (!confirm(confirmText($btn.data("nick"), status))) return;
    $btn.prop("disabled", true);
    changeStatus($btn.data("id"), $btn.data("nick"), status)
      .then(function () {
        window.location.reload();
      })
      .catch(function (error) {
        console.log(error);
        alert("User update failed · 회원 상태 변경에 실패했습니다.");
        $btn.prop("disabled", false);
      });
  });
});
