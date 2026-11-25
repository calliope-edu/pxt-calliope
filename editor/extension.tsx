/// <reference path="../node_modules/pxt-core/localtypings/pxtarget.d.ts" />
/// <reference path="../node_modules/pxt-core/built/pxtcompiler.d.ts" />
/// <reference path="../node_modules/pxt-core/built/pxtlib.d.ts" />
/// <reference path="../node_modules/pxt-core/localtypings/pxteditor.d.ts" />
/// <reference path="dapjs.d.ts" />
// import * as dialogs from "./dialogs";
import * as hostLink from "./hostLink";
import * as patch from "./patch";

pxt.editor.initExtensionsAsync = function (opts: pxt.editor.ExtensionOptions): Promise<pxt.editor.ExtensionResult> {
    pxt.debug('loading calliope mini target extensions...')

    const manyAny = Math as any;
    if (!manyAny.imul)
        manyAny.imul = function (a: number, b: number): number {
            const ah = (a >>> 16) & 0xffff;
            const al = a & 0xffff;
            const bh = (b >>> 16) & 0xffff;
            const bl = b & 0xffff;
            // the shift by 0 fixes the sign on the high part
            // the final |0 converts the unsigned value into a signed value
            return ((al * bl) + (((ah * bl + al * bh) << 16) >>> 0) | 0);
        };

    const res: pxt.editor.ExtensionResult = {
        hexFileImporters: []
    };

    pxt.usb.setFilters([{
        vendorId: 0x0D28,
        productId: 0x0204,
        classCode: 0xff,
        subclassCode: 0x03 // the ctrl pipe endpoint
    }, {
        vendorId: 0x0D28,
        productId: 0x0204,
        classCode: 0xff,
        subclassCode: 0x00 // the custom CMSIS2 endpoint
    }, {
        vendorId: 0x1366, // Segger
        productId: 0x1015 // Mini 2.0
    }, {
        vendorId: 0x1366, // Segger
        productId: 0x1025 // Mini 2.1
    }, {
        vendorId: 0x1366 // Segger
    }])

    res.mkPacketIOWrapper = hostLink.mkPacketIOWrapper;
    hostLink.initHostLink();
    res.blocklyPatch = patch.patchBlocks;
    allowBluetoothInJacdacDashboard();
    // res.showProgramTooLargeErrorAsync = dialogs.showProgramTooLargeErrorAsync;
    return Promise.resolve<pxt.editor.ExtensionResult>(res);
}

// pxt creates simulator iframes with allow="autoplay;microphone", which blocks Web Bluetooth
// in the Jacdac dashboard next to the simulator. Add "bluetooth" to the dashboard's frame;
// createFrame() returns it before it is attached, so the policy applies to its first load.
function allowBluetoothInJacdacDashboard() {
    const driver = (window as any).pxsim?.SimulatorDriver?.prototype;
    const createFrame = driver?.createFrame;
    if (typeof createFrame !== "function") {
        pxt.log("jacdac: SimulatorDriver.createFrame not found, dashboard can't use Bluetooth");
        return;
    }
    driver.createFrame = function (...args: any[]) {
        const wrapper: HTMLElement = createFrame.apply(this, args);
        const frame = wrapper?.querySelector("iframe");
        if (frame && /\/tools\/makecode-sim\//.test(frame.src)) {
            const allow = frame.getAttribute("allow") || "";
            if (!/(^|;)\s*bluetooth\b/.test(allow))
                frame.setAttribute("allow", allow ? `${allow};bluetooth` : "bluetooth");
        }
        return wrapper;
    };
}
