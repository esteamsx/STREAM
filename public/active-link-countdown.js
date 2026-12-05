function updateActiveLinkCountdowns() {
  document.querySelectorAll(".cx-link-expiry[data-countdown-deadline]").forEach((el) => {
    const deadline = Number(el.dataset.countdownDeadline);
    if (!Number.isFinite(deadline)) return;
    const totalSeconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (!totalSeconds) {
      el.textContent = "Expired";
      return;
    }
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const clock = [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
    el.textContent = `Expire in ${clock}`;
    el.setAttribute("aria-label", `Expire in ${hours} hours, ${minutes} minutes, ${seconds} seconds`);
  });
}

updateActiveLinkCountdowns();
window.setInterval(updateActiveLinkCountdowns, 1000);
