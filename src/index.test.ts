import "@testing-library/jest-dom";

import { fireEvent, within } from "@testing-library/dom";
import { EventEmitter } from "eventemitter3";
import loglevel from "loglevel";

import { Embed, MESSAGE_KIND } from "./index";

let element: HTMLDivElement;
let embed: Embed;

function postMessage(data: unknown) {
  fireEvent(
    window,
    new MessageEvent("message", {
      data,
      origin: "https://api.superapi.com.au",
    }),
  );
}

function itCallsBoundListener(kind: MESSAGE_KIND, payload: unknown = null) {
  it("calls externally bound listener", () => {
    const listener = jest.fn();

    embed.on(kind, listener);

    postMessage({ kind, data: payload });

    expect(listener).toHaveBeenCalledWith(payload);
  });
}

describe("Embed", () => {
  describe("with default options", () => {
    beforeEach(() => {
      jest.clearAllMocks();

      element = window.document.createElement("div");

      embed = new Embed({
        element,
        loaderClass: "theClass",
        url: "https://www.example.com/",
      });
    });

    describe("instantiation", () => {
      it("logs the URL the embed is being created on", () => {
        // eslint-disable-next-line @typescript-eslint/unbound-method
        expect(loglevel.info).toHaveBeenCalledWith(
          `Creating embed wrapper on element with URL: https://www.example.com/`,
        );
      });

      it("contains a loading indicator", () => {
        const scope = within(element);
        const loader = scope.getByTestId("loader");
        expect(element).toContainElement(loader);
      });

      it("shows that the element is loading", () => {
        const scope = within(element);
        const loader = scope.getByTestId("loader");
        expect(loader).toHaveTextContent("Loading...");
      });

      it("applies a class to the loader element", () => {
        const scope = within(element);
        const loader = scope.getByTestId("loader");
        expect(loader).toHaveClass("theClass");
      });

      it("creates an iFrame element when instantiated", () => {
        const scope = within(element);
        const iframe = scope.getByTestId("iframe");
        expect(element).toContainElement(iframe);
      });

      it("sets defaults dimensions on the iframe", () => {
        const scope = within(element);
        const iframe = scope.getByTestId("iframe");
        expect(iframe).toHaveAttribute("height", "0");
        expect(iframe).toHaveAttribute("width", "100%");
      });

      it("disables scrolling on the iframe", () => {
        const scope = within(element);
        const iframe = scope.getByTestId("iframe");
        expect(iframe).toHaveAttribute("scrolling", "no");
        expect(iframe).toHaveStyle({ overflow: "hidden" });
      });

      it("allows fullscreen and clipboard access in the iframe", () => {
        const scope = within(element);
        const iframe = scope.getByTestId<HTMLIFrameElement>("iframe");
        expect(iframe.allow).toBe(
          "fullscreen; clipboard-read; clipboard-write",
        );
      });

      it("removes the loader element when the load event fires", () => {
        const scope = within(element);
        const loader = scope.getByTestId("loader");

        postMessage({
          kind: MESSAGE_KIND.LOADED,
          data: null,
        });

        expect(element).not.toContainElement(loader);
      });
    });

    describe("teardown", () => {
      beforeEach(() => {
        embed.teardown();
      });

      it("logs that the embed is being removed", () => {
        // eslint-disable-next-line @typescript-eslint/unbound-method
        expect(loglevel.info).toHaveBeenCalledWith(
          `Removing embed wrapper for: https://www.example.com/`,
        );
      });

      it("removes everything under the element", () => {
        expect(element).toBeEmptyDOMElement();
      });
    });

    describe("event listeners", () => {
      it("can subscribe an event listener", () => {
        const on = embed.on(MESSAGE_KIND.TOAST, jest.fn());
        expect(on).toBeInstanceOf(EventEmitter);
      });
    });

    describe("handle messages", () => {
      it("warns when allowed origin does not match", () => {
        fireEvent(
          window,
          new MessageEvent("message", {
            origin: "https://www.badactor.com",
          }),
        );

        // eslint-disable-next-line @typescript-eslint/unbound-method
        expect(loglevel.warn).toHaveBeenCalledWith(
          "Message heard from unknown origin and will be ignored, was: https://www.badactor.com",
        );
      });

      it("logs incoming messages", () => {
        postMessage({
          hello: "world",
        });

        // eslint-disable-next-line @typescript-eslint/unbound-method
        expect(loglevel.info).toHaveBeenCalledWith(
          "Heard incoming message: undefined, with data: undefined",
        );
      });

      it("warns on unknown messages", () => {
        postMessage({
          hello: "world",
        });

        // eslint-disable-next-line @typescript-eslint/unbound-method
        expect(loglevel.warn).toHaveBeenCalledWith(
          'Received an unknown kind of message, was: {"hello":"world"}',
        );
      });

      describe("employer settings committed", () => {
        itCallsBoundListener(MESSAGE_KIND.EMPLOYER_SETTINGS_COMMITTED);
      });

      describe("employer settings updated", () => {
        itCallsBoundListener(MESSAGE_KIND.EMPLOYER_SETTINGS_UPDATED);
      });

      describe("loaded", () => {
        itCallsBoundListener(MESSAGE_KIND.LOADED);
      });

      describe("onboarding session complete committed", () => {
        itCallsBoundListener(MESSAGE_KIND.ONBOARDING_SESSION_COMMITTED);
      });

      describe("toast", () => {
        itCallsBoundListener(MESSAGE_KIND.TOAST, {
          kind: "success",
          message: "Hello world",
        });
      });

      describe("onboarding intents", () => {
        itCallsBoundListener(MESSAGE_KIND.ONBOARDING_INTENT_COMPLETED);
      });

      describe("onboarding step changes", () => {
        itCallsBoundListener(MESSAGE_KIND.ONBOARDING_STEP_CHANGED, {
          current_step: "collect_super_details",
          steps: [
            "verify_phone_number",
            "collect_employee_identity",
            "collect_employee_contact_details",
            "collect_employee_emergency_contact",
            "collect_bank_accounts",
            "collect_super_disclaimer",
            "collect_super_details",
          ],
        });
      });

      describe("mfa verification complete event", () => {
        itCallsBoundListener(MESSAGE_KIND.MFA_VERIFICATION_COMPLETED, {
          verified_at: "2025-06-11T04:56:46.372459Z",
          remote_id: null,
        });
      });

      describe("window dimensions change event", () => {
        it("logs the event", () => {
          postMessage({
            kind: MESSAGE_KIND.WINDOW_DIMENSION_CHANGE,
            data: {
              bounds: {
                height: 200,
              },
            },
          });

          // eslint-disable-next-line @typescript-eslint/unbound-method
          expect(loglevel.debug).toHaveBeenCalledWith(
            "Reacting to dimensions change of iFrame element, setting height to 200",
          );
        });

        itCallsBoundListener(MESSAGE_KIND.WINDOW_DIMENSION_CHANGE, {
          bounds: {
            height: 200,
          },
        });

        it("sets the height of the iframe", () => {
          postMessage({
            kind: MESSAGE_KIND.WINDOW_DIMENSION_CHANGE,
            data: {
              bounds: {
                height: 200,
              },
            },
          });

          const scope = within(element);
          const iframe = scope.getByTestId("iframe");
          expect(iframe).toHaveAttribute("height", "200px");
          expect(iframe).toHaveAttribute("width", "100%");
        });
      });

      describe("page loaded event", () => {
        beforeEach(() => {
          Element.prototype.scrollIntoView = jest.fn();
        });

        it("logs the event", () => {
          postMessage({
            kind: MESSAGE_KIND.PAGE_LOADED,
            data: null,
          });

          // eslint-disable-next-line @typescript-eslint/unbound-method
          expect(loglevel.debug).toHaveBeenCalledWith(
            "Reacting to page load, scrolling iFrame into view",
          );
        });

        itCallsBoundListener(MESSAGE_KIND.PAGE_LOADED);

        it("scrolls the iframe into view", () => {
          postMessage({
            kind: MESSAGE_KIND.PAGE_LOADED,
            data: null,
          });

          // eslint-disable-next-line @typescript-eslint/unbound-method
          expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
            behavior: "instant",
            block: "start",
          });
        });
      });

      describe("scroll into view event", () => {
        let scrollMarginAtCallTime: string | undefined;

        beforeEach(() => {
          scrollMarginAtCallTime = undefined;
          Element.prototype.scrollIntoView = jest.fn(function (
            this: HTMLElement,
          ) {
            scrollMarginAtCallTime = this.style.scrollMarginTop;
          });
        });

        it("logs the event", () => {
          postMessage({
            kind: MESSAGE_KIND.SCROLL_INTO_VIEW,
            data: { offsetTop: 240 },
          });

          // eslint-disable-next-line @typescript-eslint/unbound-method
          expect(loglevel.debug).toHaveBeenCalledWith(
            "Reacting to scroll into view, scrolling host to iFrame offset 240",
          );
        });

        itCallsBoundListener(MESSAGE_KIND.SCROLL_INTO_VIEW, { offsetTop: 240 });

        it("smooth-scrolls the iframe into view", () => {
          postMessage({
            kind: MESSAGE_KIND.SCROLL_INTO_VIEW,
            data: { offsetTop: 240 },
          });

          // eslint-disable-next-line @typescript-eslint/unbound-method
          expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
            behavior: "smooth",
            block: "center",
          });
        });

        it("applies a scrollMarginTop that centers the offset in the viewport", () => {
          const scope = within(element);
          const iframe = scope.getByTestId("iframe");
          const iframeHeight = iframe.getBoundingClientRect().height;

          postMessage({
            kind: MESSAGE_KIND.SCROLL_INTO_VIEW,
            data: { offsetTop: 240 },
          });

          expect(scrollMarginAtCallTime).toBe(`${iframeHeight - 2 * 240}px`);
        });

        it("restores the iframe scrollMarginTop after scrolling", () => {
          const scope = within(element);
          const iframe = scope.getByTestId("iframe");
          iframe.style.scrollMarginTop = "16px";

          postMessage({
            kind: MESSAGE_KIND.SCROLL_INTO_VIEW,
            data: { offsetTop: 240 },
          });

          expect(iframe.style.scrollMarginTop).toBe("16px");
        });
      });
    });
  });

  describe("can provide custom loaders", () => {
    it("creates the custom loader when provided", () => {
      const container = window.document.createElement("div");

      new Embed({
        element: container,
        loaderClass: "loading-class",
        url: "https://www.example.com/",
        createLoader: () => {
          const loader = window.document.createElement("div");
          loader.innerHTML = "<span>Custom Loading</span>";
          return loader;
        },
      });

      const loaderEl = container.querySelector(`[data-testid="loader"]`);
      expect(loaderEl).toBeInstanceOf(HTMLDivElement);
      expect(loaderEl?.classList.contains("loading-class")).toBe(true);
      expect(loaderEl?.innerHTML).toContain("Custom Loading");
    });
  });

  describe("can provide additional origins", () => {
    beforeEach(() => {
      jest.clearAllMocks();

      element = window.document.createElement("div");

      embed = new Embed({
        element,
        extraAllowedOrigins: ["https://www.anotherorigin.com"],
        loaderClass: "theClass",
        url: "https://www.example.com/",
      });
    });

    it("logs incoming messages", () => {
      fireEvent(
        window,
        new MessageEvent("message", {
          data: {
            hello: "world",
          },
          origin: "https://www.anotherorigin.com",
        }),
      );

      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(loglevel.info).toHaveBeenCalledWith(
        "Heard incoming message: undefined, with data: undefined",
      );
    });
  });

  describe("load error detection", () => {
    beforeEach(() => {
      jest.clearAllMocks();
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it("calls onLoadError when iframe load completes but embed is never initialised", () => {
      const container = window.document.createElement("div");
      const onLoadError = jest.fn();

      const localEmbed = new Embed({
        element: container,
        loaderClass: "theClass",
        url: "https://www.example.com/",
        onLoadError,
      });

      const scope = within(container);
      const iframe = scope.getByTestId("iframe");

      // Simulate iframe load
      fireEvent.load(iframe);

      // Before the timeout fires, the callback must not have been called
      expect(onLoadError).not.toHaveBeenCalled();

      // Advance timers to trigger the 6 second timeout
      jest.advanceTimersByTime(6000);

      expect(onLoadError).toHaveBeenCalledTimes(1);

      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(loglevel.warn).toHaveBeenCalledWith(
        "Detected embed load failure, `onLoadError` callback will be fired if available",
      );

      // Sanity check that we never flagged the embed as successfully initialised
      expect(localEmbed.embedSuccessfullyInitialized).toBe(false);
    });

    it("does not call onLoadError when LOADED message is received before timeout", () => {
      const container = window.document.createElement("div");
      const onLoadError = jest.fn();

      const localEmbed = new Embed({
        element: container,
        loaderClass: "theClass",
        url: "https://www.example.com/",
        onLoadError,
      });

      const scope = within(container);
      const iframe = scope.getByTestId("iframe");

      // Simulate iframe load
      fireEvent.load(iframe);

      // Simulate the embed reporting that it has loaded correctly
      postMessage({
        kind: MESSAGE_KIND.LOADED,
        data: null,
      });

      // At this point the flag should be set
      expect(localEmbed.embedSuccessfullyInitialized).toBe(true);

      // Advance timers past the 6 second window
      jest.advanceTimersByTime(6000);

      // onLoadError should never be called
      expect(onLoadError).not.toHaveBeenCalled();

      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(loglevel.info).toHaveBeenCalledWith(
        "Detected successful embed load",
      );
    });

    it("fires at exactly 6000ms and not at 5999ms by default", () => {
      const container = window.document.createElement("div");
      const onLoadError = jest.fn();

      new Embed({
        element: container,
        url: "https://www.example.com/",
        onLoadError,
      });

      fireEvent.load(within(container).getByTestId("iframe"));

      jest.advanceTimersByTime(5999);
      expect(onLoadError).not.toHaveBeenCalled();

      jest.advanceTimersByTime(1);
      expect(onLoadError).toHaveBeenCalledTimes(1);
    });

    it("waits for a longer custom loadTimeoutMs before calling onLoadError", () => {
      const container = window.document.createElement("div");
      const onLoadError = jest.fn();

      new Embed({
        element: container,
        url: "https://www.example.com/",
        loadTimeoutMs: 10000,
        onLoadError,
      });

      fireEvent.load(within(container).getByTestId("iframe"));

      jest.advanceTimersByTime(6000);
      expect(onLoadError).not.toHaveBeenCalled();

      jest.advanceTimersByTime(3999);
      expect(onLoadError).not.toHaveBeenCalled();

      jest.advanceTimersByTime(1);
      expect(onLoadError).toHaveBeenCalledTimes(1);
    });

    it("fires sooner when a shorter custom loadTimeoutMs is set", () => {
      const container = window.document.createElement("div");
      const onLoadError = jest.fn();

      new Embed({
        element: container,
        url: "https://www.example.com/",
        loadTimeoutMs: 2000,
        onLoadError,
      });

      fireEvent.load(within(container).getByTestId("iframe"));

      jest.advanceTimersByTime(1999);
      expect(onLoadError).not.toHaveBeenCalled();

      jest.advanceTimersByTime(1);
      expect(onLoadError).toHaveBeenCalledTimes(1);
    });

    it.each([0, -1, NaN, Infinity])(
      "falls back to the 6000ms default when loadTimeoutMs is %p",
      (loadTimeoutMs) => {
        const container = window.document.createElement("div");
        const onLoadError = jest.fn();

        new Embed({
          element: container,
          url: "https://www.example.com/",
          loadTimeoutMs,
          onLoadError,
        });

        fireEvent.load(within(container).getByTestId("iframe"));

        jest.advanceTimersByTime(5999);
        expect(onLoadError).not.toHaveBeenCalled();

        jest.advanceTimersByTime(1);
        expect(onLoadError).toHaveBeenCalledTimes(1);
      },
    );

    it("does not call onLoadError when LOADED is received before a custom loadTimeoutMs", () => {
      const container = window.document.createElement("div");
      const onLoadError = jest.fn();

      const localEmbed = new Embed({
        element: container,
        url: "https://www.example.com/",
        loadTimeoutMs: 10000,
        onLoadError,
      });

      fireEvent.load(within(container).getByTestId("iframe"));

      // Loaded after the default 6s window but before the custom one
      jest.advanceTimersByTime(8000);
      postMessage({
        kind: MESSAGE_KIND.LOADED,
        data: null,
      });

      expect(localEmbed.embedSuccessfullyInitialized).toBe(true);

      jest.advanceTimersByTime(20000);
      expect(onLoadError).not.toHaveBeenCalled();
    });
  });
});
