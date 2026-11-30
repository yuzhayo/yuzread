// Windows decoration for the genuine Chromium color popup. Its client area is never resized,
// reparented, copied or redrawn. The grip is an owned, nonactivating tool strip, not a BrowserWindow.
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#define UNICODE
#include <windows.h>
#include <windowsx.h>
#include <commctrl.h>
#include <node_api.h>
#include <algorithm>
#include <cstring>
#include <cwchar>
#include <memory>
#include <new>

namespace {
constexpr wchar_t gripClass[] = L"Yuzread.Library.ColorPickerGrip";
constexpr UINT_PTR frameId = 1;
struct Frame {
    HWND library, popup;
    HWND grip = nullptr, keyTarget = nullptr;
    POINT offset{}, position{};
    bool dragging = false, positioned = false;
};
using FrameRef = std::shared_ptr<Frame>;
LRESULT CALLBACK paletteProc(HWND, UINT, WPARAM, LPARAM, UINT_PTR, DWORD_PTR);

FrameRef attached(HWND popup) {
    DWORD_PTR value = 0;
    if (!popup || !GetWindowSubclass(popup, paletteProc, frameId, &value))
        return {};
    return *reinterpret_cast<FrameRef*>(value);
}
int stripHeight(HWND popup) { return MulDiv(28, GetDpiForWindow(popup), 96); }

void alignGrip(const Frame& frame) {
    if (!frame.grip)
        return;
    if (!IsWindowVisible(frame.popup)) {
        ShowWindow(frame.grip, SW_HIDE);
        return;
    }
    RECT box{};
    if (!GetWindowRect(frame.popup, &box))
        return;
    const int height = stripHeight(frame.popup);
    SetWindowPos(frame.grip, nullptr, box.left, box.top - height, box.right - box.left, height,
                 SWP_NOACTIVATE | SWP_NOZORDER | SWP_SHOWWINDOW);
}

void place(Frame& frame, LONG x, LONG y) {
    RECT box{}, area{};
    if (!GetWindowRect(frame.popup, &box) || !GetClientRect(frame.library, &area))
        return;
    MapWindowPoints(frame.library, nullptr, reinterpret_cast<POINT*>(&area), 2);
    area.top += stripHeight(frame.popup);
    x = std::clamp(x, area.left, std::max(area.left, area.right - (box.right - box.left)));
    y = std::clamp(y, area.top, std::max(area.top, area.bottom - (box.bottom - box.top)));
    frame.position = {x, y};
    frame.positioned = true;
    if (box.left == x && box.top == y) {
        alignGrip(frame);
        return;
    }
    SetWindowPos(frame.popup, nullptr, x, y, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
}

void paintGrip(HWND grip) {
    PAINTSTRUCT paint{};
    HDC dc = BeginPaint(grip, &paint);
    RECT strip{};
    GetClientRect(grip, &strip);
    FillRect(dc, &strip, GetSysColorBrush(COLOR_BTNFACE));
    SetBkMode(dc, TRANSPARENT);
    SetTextColor(dc, GetSysColor(COLOR_BTNTEXT));
    NONCLIENTMETRICSW metrics{};
    metrics.cbSize = sizeof(metrics);
    const UINT dpi = GetDpiForWindow(grip);
    HFONT font = SystemParametersInfoForDpi(SPI_GETNONCLIENTMETRICS, sizeof(metrics), &metrics, 0, dpi)
                     ? CreateFontIndirectW(&metrics.lfMessageFont)
                     : nullptr;
    auto previous = SelectObject(dc, font ? static_cast<HGDIOBJ>(font) : GetStockObject(DEFAULT_GUI_FONT));
    strip.left += MulDiv(8, dpi, 96);
    DrawTextW(dc, L"Color picker", -1, &strip, DT_SINGLELINE | DT_VCENTER | DT_NOPREFIX);
    SelectObject(dc, previous);
    if (font)
        DeleteObject(font);
    EndPaint(grip, &paint);
}

LRESULT CALLBACK gripProc(HWND grip, UINT msg, WPARAM wp, LPARAM lp) {
    const auto frame = attached(GetWindow(grip, GW_OWNER));
    if (!frame)
        return DefWindowProcW(grip, msg, wp, lp);
    switch (msg) {
    case WM_MOUSEACTIVATE:
        return MA_NOACTIVATE;
    case WM_NCHITTEST:
        return HTCAPTION;
    case WM_SETCURSOR:
        SetCursor(LoadCursorW(nullptr, IDC_SIZEALL));
        return TRUE;
    case WM_PAINT:
        paintGrip(grip);
        return 0;
    case WM_NCLBUTTONDOWN:
        if (wp == HTCAPTION) {
            RECT box{};
            GetWindowRect(frame->popup, &box);
            frame->offset = {GET_X_LPARAM(lp) - box.left, GET_Y_LPARAM(lp) - box.top};
            SetCapture(grip);
            frame->dragging = GetCapture() == grip;
            return 0;
        }
        break;
    case WM_MOUSEMOVE:
    case WM_LBUTTONUP:
        if (frame->dragging && GetCapture() == grip) {
            if (msg == WM_MOUSEMOVE && !(wp & MK_LBUTTON))
                return 0;
            POINT at{GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
            ClientToScreen(grip, &at);
            place(*frame, at.x - frame->offset.x, at.y - frame->offset.y);
            if (msg == WM_LBUTTONUP) {
                frame->dragging = false;
                ReleaseCapture();
            }
            return 0;
        }
        break;
    case WM_CANCELMODE:
        if (frame->dragging && GetCapture() == grip)
            ReleaseCapture();
        [[fallthrough]];
    case WM_CAPTURECHANGED:
        frame->dragging = false;
        break;
    case WM_NCDESTROY:
        if (frame->grip == grip)
            frame->grip = nullptr;
        break;
    }
    return DefWindowProcW(grip, msg, wp, lp);
}

// The swatch keeps keyboard focus. Ordinary keys still go directly to Chromium.
LRESULT CALLBACK pickerKeys(HWND window, UINT msg, WPARAM wp, LPARAM lp, UINT_PTR id, DWORD_PTR) {
    if (msg == WM_NCDESTROY)
        RemoveWindowSubclass(window, pickerKeys, id);
    if (msg == WM_SYSKEYDOWN && (static_cast<DWORD_PTR>(lp) & (1u << 29)) && wp >= VK_LEFT &&
        wp <= VK_DOWN) {
        const auto frame = attached(reinterpret_cast<HWND>(id));
        RECT box{};
        if (frame && IsWindowVisible(frame->popup) && GetWindowRect(frame->popup, &box)) {
            int step = MulDiv(10, GetDpiForWindow(frame->popup), 96);
            place(*frame, box.left + step * (int(wp == VK_RIGHT) - int(wp == VK_LEFT)),
                  box.top + step * (int(wp == VK_DOWN) - int(wp == VK_UP)));
            return 0;
        }
    }
    return DefSubclassProc(window, msg, wp, lp);
}

LRESULT CALLBACK paletteProc(HWND popup, UINT msg, WPARAM wp, LPARAM lp, UINT_PTR id, DWORD_PTR data) {
    // Nested messages (including destruction) can occur inside a placement or Chromium callback.
    const FrameRef frame = *reinterpret_cast<FrameRef*>(data);
    if (msg == WM_WINDOWPOSCHANGING) {
        const auto result = DefSubclassProc(popup, msg, wp, lp);
        auto& pos = *reinterpret_cast<WINDOWPOS*>(lp);
        if (frame->positioned && !(pos.flags & SWP_NOMOVE)) {
            pos.x = frame->position.x;
            pos.y = frame->position.y;
        }
        return result;
    }
    if (msg == WM_WINDOWPOSCHANGED || msg == WM_DPICHANGED) {
        const auto result = DefSubclassProc(popup, msg, wp, lp);
        alignGrip(*frame);
        return result;
    }
    if (msg == WM_NCDESTROY) {
        if (frame->keyTarget)
            RemoveWindowSubclass(frame->keyTarget, pickerKeys, reinterpret_cast<UINT_PTR>(popup));
        RemoveWindowSubclass(popup, paletteProc, id);
        if (frame->grip && GetWindow(frame->grip, GW_OWNER) == popup)
            DestroyWindow(frame->grip);
        frame->grip = nullptr;
        delete reinterpret_cast<FrameRef*>(data);
    }
    return DefSubclassProc(popup, msg, wp, lp);
}

struct Lookup {
    HWND owner;
    HWND popup = nullptr;
};
BOOL CALLBACK findPicker(HWND w, LPARAM param) {
    auto& lookup = *reinterpret_cast<Lookup*>(param);
    constexpr LONG flags = WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE;
    if (GetWindow(w, GW_OWNER) != lookup.owner || !IsWindowVisible(w) ||
        !(GetWindowLongW(w, GWL_STYLE) & WS_POPUP) || (GetWindowLongW(w, GWL_EXSTYLE) & flags) != flags)
        return TRUE;
    wchar_t cls[80]{};
    if (!GetClassNameW(w, cls, 80) || std::wcscmp(cls, L"Chrome_WidgetWin_1") != 0)
        return TRUE;
    if (lookup.popup) {
        lookup.popup = nullptr;
        return FALSE;
    } // Not unique: do not decorate either one.
    lookup.popup = w;
    return TRUE;
}

bool attachGrip(HWND owner) {
    DWORD pid = 0;
    DWORD thread = GetWindowThreadProcessId(owner, &pid);
    if (thread != GetCurrentThreadId() || pid != GetCurrentProcessId())
        return false;
    Lookup lookup{owner};
    EnumThreadWindows(thread, findPicker, reinterpret_cast<LPARAM>(&lookup));
    HWND popup = lookup.popup;
    if (!popup)
        return false;
    if (auto existing = attached(popup))
        return existing->grip && IsWindowVisible(existing->grip);
    RECT box{};
    if (!GetWindowRect(popup, &box) || IsRectEmpty(&box))
        return false;
    WNDCLASSW cls{};
    cls.lpfnWndProc = gripProc;
    cls.hInstance = GetModuleHandleW(nullptr);
    cls.lpszClassName = gripClass;
    WNDCLASSW registered{};
    if (GetClassInfoW(cls.hInstance, gripClass, &registered)) {
        if (registered.lpfnWndProc != gripProc)
            return false;
    } else if (!RegisterClassW(&cls))
        return false;
    auto frame = std::make_shared<Frame>(Frame{owner, popup});
    auto* binding = new FrameRef(frame);
    if (!SetWindowSubclass(popup, paletteProc, frameId, reinterpret_cast<DWORD_PTR>(binding))) {
        delete binding;
        return false;
    }
    frame->grip = CreateWindowExW(WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE, gripClass, L"Move color picker",
                                  WS_POPUP, 0, 0, 0, 0, popup, nullptr, cls.hInstance, nullptr);
    if (!frame->grip) {
        if (RemoveWindowSubclass(popup, paletteProc, frameId))
            delete binding;
        return false;
    }
    HWND focus = GetFocus();
    if (!focus || (focus != owner && !IsChild(owner, focus) && focus != popup && !IsChild(popup, focus)))
        focus = owner;
    if (SetWindowSubclass(focus, pickerKeys, reinterpret_cast<UINT_PTR>(popup), 0))
        frame->keyTarget = focus;
    place(*frame, box.left, box.top);
    alignGrip(*frame);
    return true;
}

napi_value attach(napi_env env, napi_callback_info info) {
    size_t argc = 1, size = 0;
    napi_value arg, result;
    void* raw = nullptr;
    bool buffer = false, ok = false;
    if (napi_get_cb_info(env, info, &argc, &arg, nullptr, nullptr) == napi_ok && argc == 1 &&
        napi_is_buffer(env, arg, &buffer) == napi_ok && buffer &&
        napi_get_buffer_info(env, arg, &raw, &size) == napi_ok && size == sizeof(HWND)) {
        HWND owner;
        std::memcpy(&owner, raw, size);
        try {
            ok = attachGrip(owner);
        } catch (const std::bad_alloc&) {
            ok = false;
        }
    }
    return napi_get_boolean(env, ok, &result) == napi_ok ? result : nullptr;
}
} // namespace

NAPI_MODULE_INIT() {
    napi_value function;
    return napi_create_function(env, "frameLibraryPicker", NAPI_AUTO_LENGTH, attach, nullptr, &function) ==
                   napi_ok
               ? function
               : nullptr;
}
