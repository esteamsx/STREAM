function updateActiveLinkCountdowns() {
  document.querySelectorAll(".cx-link-expiry[data-countdown-deadline]").forEach((el) => {
    const deadline = Number(el.dataset.countdownDeadline);
    if (!Number.isFinite(deadline)) return;
    let seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (!seconds) {
      el.textContent = "Expired";
      return;
    }
    const days = Math.floor(seconds / 86400);
    seconds %= 86400;
    const hours = Math.floor(seconds / 3600);
    seconds %= 3600;
    const minutes = Math.floor(seconds / 60);
    seconds %= 60;
    const remaining = days
      ? `${days}d ${hours}h ${minutes}m ${seconds}s`
      : hours
        ? `${hours}h ${minutes}m ${seconds}s`
        : `${minutes}m ${seconds}s`;
    el.textContent = `Expire in ${remaining}`;
    el.setAttribute("aria-label", `Expire in ${days ? `${days} days, ` : ""}${hours} hours, ${minutes} minutes, ${seconds} seconds`);
  });
}

updateActiveLinkCountdowns();
window.setInterval(updateActiveLinkCountdowns, 1000);
