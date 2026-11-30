import Swal from "sweetalert2";

const base = Swal.mixin({
  background: "#f4f0e8",
  color: "#0b0b14",
  confirmButtonColor: "#6ba37e",
  cancelButtonColor: "#0b0b14",
  reverseButtons: true,
});

/**
 * Confirm dialog that runs the action inside the dialog (with a spinner).
 * Resolves true when the action succeeded, false when cancelled.
 */
export const confirmAction = ({
  title,
  text,
  confirmText = "Confirm",
  danger = false,
  onConfirm,
}) =>
  base
    .fire({
      icon: danger ? "warning" : "question",
      title,
      text,
      showCancelButton: true,
      confirmButtonText: confirmText,
      confirmButtonColor: danger ? "#dc2626" : "#6ba37e",
      focusCancel: danger, // destructive actions default to "Cancel"
      showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(),
      preConfirm: async () => {
        try {
          await onConfirm();
          return true;
        } catch (err) {
          Swal.showValidationMessage(
            err.response?.data?.message || "Something went wrong",
          );
          return false; // keep the dialog open so the user can read the reason
        }
      },
    })
    .then((r) => r.isConfirmed);

export const toast = (icon, title) =>
  base.fire({
    toast: true,
    position: "top-end",
    icon,
    title,
    showConfirmButton: false,
    timer: 2500,
    timerProgressBar: true,
  });
