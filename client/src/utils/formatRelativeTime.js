const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

const UNITS = [
    ["year", 365 * 24 * 60 * 60],
    ["month", 30 * 24 * 60 * 60],
    ["day", 24 * 60 * 60],
    ["hour", 60 * 60],
    ["minute", 60],
    ["second", 1],
];

export function formatRelativeTime(value) {
    const time = new Date(value).getTime();
    if (Number.isNaN(time)) return "";
    const diffSec = Math.round((time - Date.now()) / 1000);
    for (const [unit, secs] of UNITS) {
        if (Math.abs(diffSec) >= secs || unit === "second") {
            return rtf.format(Math.round(diffSec / secs), unit);
        }
    }
    return "";
}
