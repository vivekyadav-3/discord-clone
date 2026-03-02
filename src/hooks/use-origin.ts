export const useOrigin = () => {
    if (typeof window !== "undefined" && window.location.origin) {
        return window.location.origin;
    }
    return "";
}
