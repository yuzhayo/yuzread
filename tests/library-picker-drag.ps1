param([Parameter(Mandatory=$true)][long]$LibraryHandle, [Parameter(Mandatory=$true)][int]$LibraryPid)
$ErrorActionPreference='Stop'
$target=Get-CimInstance Win32_Process -Filter "ProcessId=$LibraryPid"
if (!$target -or $target.Name -ne 'yuzread-library.exe' -or $target.CommandLine -notmatch '--qa-profile=') { throw 'Expected the isolated QA Library' }

# Target only this QA window's native mouse queue. Never take foreground or move the desktop cursor.
Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Threading;
using System.Runtime.InteropServices;

public static class LibraryPickerDragProof
{
    [StructLayout(LayoutKind.Sequential)]
    struct Point
    {
        public int X, Y;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct Rect
    {
        public int Left, Top, Right, Bottom;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct GuiThreadInfo
    {
        public int Size, Flags;
        public IntPtr Active, Focus, Capture, Menu, Move, Caret;
        public Rect CaretRect;
    }
    [DllImport("user32.dll")]
    static extern bool GetGUIThreadInfo(uint thread, ref GuiThreadInfo info);
    delegate bool Visit(IntPtr window, IntPtr arg);
    [DllImport("user32.dll")]
    static extern bool EnumThreadWindows(uint thread, Visit visit, IntPtr arg);
    [DllImport("user32.dll")]
    static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
    [DllImport("user32.dll")]
    static extern IntPtr GetWindow(IntPtr window, int command);
    [DllImport("user32.dll")]
    static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern int GetClassName(IntPtr window, StringBuilder text, int size);
    [DllImport("user32.dll")]
    static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")]
    static extern bool GetWindowRect(IntPtr window, out Rect rect);
    [DllImport("user32.dll")]
    static extern bool GetClientRect(IntPtr window, out Rect rect);
    [DllImport("user32.dll")]
    static extern bool ClientToScreen(IntPtr window, ref Point point);
    [DllImport("user32.dll")]
    static extern bool ScreenToClient(IntPtr window, ref Point point);
    [DllImport("user32.dll")]
    static extern IntPtr SendMessageTimeout(IntPtr w, uint m, IntPtr wp, IntPtr lp, uint flags, uint timeout,
                                            out IntPtr result);
    [DllImport("user32.dll")]
    static extern bool PostMessage(IntPtr window, uint message, IntPtr flags, IntPtr point);
    [DllImport("user32.dll")]
    static extern bool PrintWindow(IntPtr window, IntPtr dc, uint flags);
    [DllImport("user32.dll")]
    static extern IntPtr GetDC(IntPtr window);
    [DllImport("user32.dll")]
    static extern int ReleaseDC(IntPtr window, IntPtr dc);
    [DllImport("gdi32.dll")]
    static extern IntPtr CreateCompatibleDC(IntPtr reference);
    [DllImport("gdi32.dll")]
    static extern IntPtr CreateCompatibleBitmap(IntPtr dc, int width, int height);
    [DllImport("gdi32.dll")]
    static extern IntPtr SelectObject(IntPtr dc, IntPtr obj);
    [DllImport("gdi32.dll")]
    static extern uint GetPixel(IntPtr dc, int x, int y);
    [DllImport("gdi32.dll")]
    static extern bool DeleteDC(IntPtr dc);
    [DllImport("gdi32.dll")]
    static extern bool DeleteObject(IntPtr obj);

    static string PalettePixels(IntPtr popup, Rect client)
    {
        IntPtr target = GetDC(popup), dc = CreateCompatibleDC(target);
        IntPtr bitmap = CreateCompatibleBitmap(target, client.Right, client.Bottom),
               previous = SelectObject(dc, bitmap);
        try
        {
            if (!PrintWindow(popup, dc, 3))
                throw new Exception("Cannot capture live popup client");
            var colors = new System.Collections.Generic.HashSet<uint>();
            var result = new StringBuilder();
            foreach (int x in new[] { 1, 2, 3, 4 })
                foreach (int y in new[] { 1, 2, 3 })
                {
                    uint pixel = GetPixel(dc, x * client.Right / 5, y * client.Bottom / 8);
                    colors.Add(pixel);
                    result.Append(pixel).Append(',');
                }
            if (colors.Count < 4)
                throw new Exception("The native palette did not paint its color field");
            return result.ToString();
        }
        finally
        {
            SelectObject(dc, previous);
            DeleteObject(bitmap);
            DeleteDC(dc);
            ReleaseDC(popup, target);
        }
    }

    static IntPtr Popup(IntPtr owner, uint thread, string className = "Chrome_WidgetWin_1")
    {
        IntPtr found = IntPtr.Zero;
        EnumThreadWindows(thread, delegate(IntPtr w, IntPtr unused) {
            if (GetWindow(w, 4) != owner || !IsWindowVisible(w))
                return true;
            var name = new StringBuilder(80);
            GetClassName(w, name, name.Capacity);
            if (name.ToString() == className)
            {
                if (found != IntPtr.Zero)
                {
                    found = IntPtr.Zero;
                    return false;
                }
                found = w;
            }
            return true;
        }, IntPtr.Zero);
        return found;
    }
    static IntPtr Mouse(IntPtr w, uint message, int flags, Point point)
    {
        IntPtr result;
        var xy = new IntPtr((point.X & 65535) | (point.Y << 16));
        if (SendMessageTimeout(w, message, new IntPtr(flags), xy, 2, 2000, out result) == IntPtr.Zero)
            throw new Exception("QA window failed to process message 0x" + message.ToString("x"));
        return result;
    }
    static void QueueMouse(IntPtr window, uint message, int flags, Point point)
    {
        if (!PostMessage(window, message, new IntPtr(flags), new IntPtr((point.X & 65535) | (point.Y << 16))))
            throw new Exception("Cannot queue mouse input to the QA picker");
    }
    public static string Check(long hwnd, uint expectedPid)
    {
        IntPtr oldDpi = SetThreadDpiAwarenessContext(new IntPtr(-4));
        try
        {
            var owner = new IntPtr(hwnd);
            uint pid;
            uint thread = GetWindowThreadProcessId(owner, out pid);
            if (pid != expectedPid)
                throw new Exception("Not the requested QA Library");
            IntPtr popup = Popup(owner, thread);
            if (popup == IntPtr.Zero)
                throw new Exception("No unique visible picker");
            Rect start, client, library;
            GetWindowRect(popup, out start);
            GetClientRect(popup, out client);
            GetWindowRect(owner, out library);
            IntPtr grip = Popup(popup, thread, "Yuzread.Library.ColorPickerGrip");
            Rect header;
            if (grip == IntPtr.Zero || !GetWindowRect(grip, out header) || header.Bottom != start.Top ||
                header.Left != start.Left || header.Right != start.Right)
                throw new Exception("Missing attached picker grip");
            Point cursor =
                new Point { X = (header.Left + header.Right) / 2, Y = (header.Top + header.Bottom) / 2 };
            string pixels = PalettePixels(popup, client);
            if (Mouse(grip, 0x84, 0, cursor).ToInt32() != 2)
                throw new Exception("Picker grip is not hit-testable");
            IntPtr activation;
            if (SendMessageTimeout(grip, 0x21, owner, new IntPtr((0xA1 << 16) | 2), 2, 2000, out activation) == IntPtr.Zero || activation.ToInt32() != 3)
                throw new Exception("Clicking the grip would take focus from the picker");
            int dx = start.Left - library.Left > 80 ? -6 : 6, dy = start.Top - library.Top > 60 ? -4 : 4;
            QueueMouse(grip, 0xA1, 2, cursor); // WM_NCLBUTTONDOWN, HTCAPTION
            try
            {
                for (int i = 1; i <= 10; i++)
                {
                    cursor.X += dx;
                    cursor.Y += dy;
                    Point at = cursor;
                    ScreenToClient(grip, ref at);
                    QueueMouse(grip, 0x200, 1, at); // WM_MOUSEMOVE with left button held
                    Thread.Sleep(40);
                    Rect box, content, liveHeader;
                    GetWindowRect(popup, out box);
                    GetClientRect(popup, out content);
                    var held = new GuiThreadInfo();
                    held.Size = Marshal.SizeOf(held);
                    if (!GetGUIThreadInfo(thread, ref held) || held.Capture != grip)
                        throw new Exception("Grip lost capture during the gesture");
                    if (!GetWindowRect(grip, out liveHeader) || liveHeader.Bottom != box.Top ||
                        liveHeader.Left != box.Left || liveHeader.Right != box.Right ||
                        !IsWindowVisible(grip) || Popup(owner, thread) != popup || !IsWindowVisible(popup) ||
                        box.Left != start.Left + i * dx || box.Top != start.Top + i * dy ||
                        !client.Equals(content))
                        throw new Exception("Palette changed or failed to track held sample " + i +
                                            "; HWND=" + Popup(owner, thread) + " (expected " + popup +
                                            "), delta=" + (box.Left - start.Left) + "," +
                                            (box.Top - start.Top) + ", client=" + content.Right + "x" +
                                            content.Bottom);
                    string livePixels = PalettePixels(popup, client);
                    if (livePixels != pixels)
                        throw new Exception("Palette artwork changed while dragging at sample " + i +
                                            " before=" + pixels + " after=" + livePixels);
                }
            }
            finally
            {
                if (Popup(owner, thread) == popup)
                {
                    Point end = cursor;
                    ScreenToClient(grip, ref end);
                    QueueMouse(grip, 0x202, 0, end);
                }
            }
            Thread.Sleep(80);
            Rect stationary;
            GetWindowRect(owner, out stationary);
            if (!stationary.Equals(library) || Popup(owner, thread) != popup)
                throw new Exception("Release moved Library or replaced the picker");
            if (PalettePixels(popup, client) != pixels)
                throw new Exception("Release changed the painted palette");
            GuiThreadInfo info = new GuiThreadInfo();
            info.Size = Marshal.SizeOf(info);
            if (!GetGUIThreadInfo(thread, ref info) || info.Capture == grip)
                throw new Exception("Picker did not release mouse capture");
            IntPtr keyTarget = info.Focus == IntPtr.Zero ? owner : info.Focus, result;
            Rect afterDrag, afterKey;
            GetWindowRect(popup, out afterDrag);
            if (SendMessageTimeout(keyTarget, 0x104, new IntPtr(0x27), new IntPtr(0x20000001), 2, 2000,
                                   out result) == IntPtr.Zero)
                throw new Exception("Native Alt+Right not delivered");
            GetWindowRect(popup, out afterKey);
            if (afterKey.Left <= afterDrag.Left || Popup(owner, thread) != popup)
                throw new Exception("Keyboard nudge did not move the same picker");
            // Drive the grip beyond the owner's bottom-right corner. Both parts must stay usable inside it.
            GetWindowRect(grip,out header);
            cursor = new Point{X=(header.Left+header.Right)/2,Y=(header.Top+header.Bottom)/2};
            Mouse(grip,0xA1,2,cursor);
            Point corner = new Point{X=library.Right+300,Y=library.Bottom+300};
            ScreenToClient(grip,ref corner);Mouse(grip,0x200,1,corner);
            GetWindowRect(grip,out header);GetWindowRect(popup,out afterKey);
            if(header.Bottom!=afterKey.Top || afterKey.Right>library.Right || afterKey.Bottom>library.Bottom || header.Top<library.Top) throw new Exception("Picker escaped Library bounds at the edge");
            Point release = new Point{X=library.Right+300,Y=library.Bottom+300};ScreenToClient(grip,ref release);Mouse(grip,0x202,0,release);
            Point choice = new Point { X = client.Right * 2 / 3, Y = client.Bottom / 5 };
            Mouse(popup, 0x200, 0, choice);
            Mouse(popup, 0x201, 1, choice);
            Mouse(popup, 0x202, 0, choice);
            return "Same visible chooser HWND " + popup +
                   " tracked ten held mouse positions, release and color selection; client " +
                   client.Right + "x" + client.Bottom;
        }
        finally
        {
            SetThreadDpiAwarenessContext(oldDpi);
        }
    }
}
'@
[LibraryPickerDragProof]::Check($LibraryHandle,$LibraryPid)
