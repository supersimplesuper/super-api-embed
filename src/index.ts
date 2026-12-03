import { EventEmitter } from "eventemitter3";
import log from "loglevel";

import { MESSAGE_KIND } from "./services/messages";
import type {
  Data as EmployerSettingsCommittedDataV1,
  Message as EmployerSettingsCommittedMessageV1,
} from "./services/messages/v1/employer_settings_committed";
import type {
  Data as EmployerSettingsUpdatedDataV1,
  Message as EmployerSettingsUpdatedMessageV1,
} from "./services/messages/v1/employer_settings_updated";
import type {
  Data as LoadedMessageDataV1,
  Message as LoadedMessageV1,
} from "./services/messages/v1/loaded";
import type { MessageV1 } from "./services/messages/v1/message";
import type {
  Data as MfaVerificationCompleteDataV1,
  Message as MfaVerificationCompleteMessageV1,
} from "./services/messages/v1/mfa_verification_complete";
import type {
  Data as OnboardingIntentCompletedDataV1,
  Message as OnboardingIntentCompletedMessageV1,
} from "./services/messages/v1/onboarding_intent_completed";
import type {
  Data as OnboardingSessionCommittedDataV1,
  Message as OnboardingSessionCommittedMessageV1,
} from "./services/messages/v1/onboarding_session_committed";
import type {
  Data as OnboardingSessionFinishedDataV1,
  Message as OnboardingSessionFinishedMessageV1,
} from "./services/messages/v1/onboarding_session_finished";
import type {
  Data as OnboardingStepChangedDataV1,
  Message as OnboardingStepChangedMessageV1,
} from "./services/messages/v1/onboarding_step_changed";
import type {
  Data as PageLoadedDataV1,
  Message as PageLoadedMessageV1,
} from "./services/messages/v1/page_loaded";
import type {
  Data as ScrollIntoViewDataV1,
  Message as ScrollIntoViewMessageV1,
} from "./services/messages/v1/scroll_into_view";
import type {
  Data as ToastMessageDataV1,
  Kind as ToastKindV1,
  Message as ToastMessageV1,
} from "./services/messages/v1/toast";
import type {
  Data as WindowDimensionChangeMessageDataV1,
  Message as WindowDimensionChangeMessageV1,
} from "./services/messages/v1/window_dimension_change";

export { MESSAGE_KIND };
export { MessageV1 };
export { EmployerSettingsCommittedDataV1, EmployerSettingsCommittedMessageV1 };
export { EmployerSettingsUpdatedDataV1, EmployerSettingsUpdatedMessageV1 };
export { MfaVerificationCompleteDataV1, MfaVerificationCompleteMessageV1 };
export { OnboardingIntentCompletedDataV1, OnboardingIntentCompletedMessageV1 };
export {
  OnboardingSessionCommittedDataV1,
  OnboardingSessionCommittedMessageV1,
};
export { OnboardingSessionFinishedDataV1, OnboardingSessionFinishedMessageV1 };
export { OnboardingStepChangedDataV1, OnboardingStepChangedMessageV1 };
export { PageLoadedDataV1, PageLoadedMessageV1 };
export { ScrollIntoViewDataV1, ScrollIntoViewMessageV1 };
export { ToastKindV1, ToastMessageDataV1, ToastMessageV1 };
export { LoadedMessageDataV1, LoadedMessageV1 };
export { WindowDimensionChangeMessageDataV1, WindowDimensionChangeMessageV1 };

export type AvailableMessages =
  | EmployerSettingsCommittedMessageV1
  | EmployerSettingsUpdatedMessageV1
  | LoadedMessageV1
  | MfaVerificationCompleteMessageV1
  | OnboardingIntentCompletedMessageV1
  | OnboardingSessionCommittedMessageV1
  | OnboardingSessionFinishedMessageV1
  | OnboardingStepChangedMessageV1
  | PageLoadedMessageV1
  | ScrollIntoViewMessageV1
  | ToastMessageV1
  | WindowDimensionChangeMessageV1;

export type MessageKindToTypeMap = {
  [MESSAGE_KIND.EMPLOYER_SETTINGS_COMMITTED]: EmployerSettingsCommittedDataV1;
  [MESSAGE_KIND.EMPLOYER_SETTINGS_UPDATED]: EmployerSettingsUpdatedDataV1;
  [MESSAGE_KIND.LOADED]: null;
  [MESSAGE_KIND.MFA_VERIFICATION_COMPLETED]: MfaVerificationCompleteDataV1;
  [MESSAGE_KIND.ONBOARDING_INTENT_COMPLETED]: OnboardingIntentCompletedDataV1;
  [MESSAGE_KIND.ONBOARDING_SESSION_COMMITTED]: OnboardingSessionCommittedDataV1;
  [MESSAGE_KIND.ONBOARDING_SESSION_FINISHED]: OnboardingSessionFinishedDataV1;
  [MESSAGE_KIND.ONBOARDING_STEP_CHANGED]: OnboardingStepChangedDataV1;
  [MESSAGE_KIND.PAGE_LOADED]: PageLoadedDataV1;
  [MESSAGE_KIND.SCROLL_INTO_VIEW]: ScrollIntoViewDataV1;
  [MESSAGE_KIND.TOAST]: ToastMessageDataV1;
  [MESSAGE_KIND.WINDOW_DIMENSION_CHANGE]: WindowDimensionChangeMessageDataV1;
};

// What origins are we allowed to receive messages from
const defaultAllowedOrigins = ["https://api.superapi.com.au"];

// How long (in milliseconds) after the iFrame `load` event we wait for the
// embed to report that it has loaded before treating it as a load failure.
const DEFAULT_LOAD_TIMEOUT_MS = 3000;

// The longest load timeout we accept; anything larger is clamped to this.
const MAX_LOAD_TIMEOUT_MS = 30000;

// Controls the kind of options that we're allowed to pass into the embed to
// configure it.
export type Options = {
  element: HTMLElement;
  extraAllowedOrigins?: Array<string>;
  createLoader?: () => HTMLDivElement;
  loaderClass?: string;
  loadTimeoutMs?: number;
  onLoadError?: () => void;
  url: string;
};

export class Embed {
  // The constructed iFrame element that will show the `url`
  iframe: HTMLIFrameElement;

  // Shown before the iFrame has been loaded
  loader: HTMLDivElement | null;

  // Message listener for messages emitted via the iFrame using the
  // `postMessage` functionality
  handleMessageBound: (event: MessageEvent) => void;

  // Holds the configured options for the embed
  options: Options;

  // Holds the subscriber system for events related to the iFrame
  bus: EventEmitter;

  // What origins will we listen to messages from?
  allowedOrigins: Array<string>;

  // Track the responsiveness timer, if this is fired then we assume a problem
  // with loading the embed.
  responsiveTimer: ReturnType<typeof setTimeout> | null;

  // Track if the embed has successfully loaded. Set to true when the
  embedSuccessfullyInitialized: boolean;

  constructor(options: Options) {
    this.embedSuccessfullyInitialized = false;
    this.responsiveTimer = null;
    this.options = options;

    log.info(`Creating embed wrapper on element with URL: ${this.options.url}`);

    // Setup the allowed origins that we listen to messages from
    this.allowedOrigins = defaultAllowedOrigins.concat(
      this.options.extraAllowedOrigins ? this.options.extraAllowedOrigins : [],
    );

    // Setup the event bus so others may subscribe the events
    this.bus = new EventEmitter();

    // Bind the scope of this function to the class but also assign it to a
    // variable so it can be unbound again when we teardown the class.
    this.handleMessageBound = this.handleMessage.bind(this);
    window.addEventListener("message", this.handleMessageBound);

    // Setup the iframe
    this.iframe = window.document.createElement("iframe");
    this.iframe.setAttribute("data-testid", "iframe");
    this.iframe.src = this.options.url;
    this.iframe.width = "100%";
    this.iframe.height = "0";
    this.iframe.setAttribute("data-testid", "iframe");
    this.iframe.setAttribute("scrolling", "no");
    this.iframe.style.overflow = "hidden";
    this.iframe.allow = "fullscreen; clipboard-read; clipboard-write";

    // Invalid values (not a number, NaN, 0 or negative) use the default.
    // Infinity and anything above the maximum are clamped to the maximum.
    const configuredTimeout = this.options.loadTimeoutMs;
    const loadTimeoutMs =
      typeof configuredTimeout === "number" && configuredTimeout > 0
        ? Math.min(configuredTimeout, MAX_LOAD_TIMEOUT_MS)
        : DEFAULT_LOAD_TIMEOUT_MS;

    this.iframe.addEventListener("load", () => {
      this.responsiveTimer = setTimeout(() => {
        if (
          this.embedSuccessfullyInitialized === false &&
          this.options.onLoadError !== undefined
        ) {
          log.warn(
            "Detected embed load failure, `onLoadError` callback will be fired if available",
          );
          this.options.onLoadError();
        } else {
          log.info("Detected successful embed load");
        }
      }, loadTimeoutMs);
    });

    // Setup the loader element, this is displayed before the iFrame is ready
    // Partners can provide a function that creates the loading element, so they
    // can create their own cards.
    const loader = options.createLoader
      ? options.createLoader()
      : window.document.createElement("div");

    loader.setAttribute("data-testid", "loader");

    if (!options.createLoader) {
      loader.innerHTML = "Loading...";
    }

    this.loader = loader;

    if (this.options.loaderClass) {
      this.loader.classList.add(this.options.loaderClass);
    }

    // Finally, append both elements, the loader will automatically be removed
    // when the iFrame has finished loading
    this.options.element.appendChild(this.loader);
    this.options.element.appendChild(this.iframe);
  }

  public teardown() {
    log.info(`Removing embed wrapper for: ${this.options.url}`);
    window.removeEventListener("message", this.handleMessageBound);
    this.options.element.innerHTML = "";
    this.bus.removeAllListeners();
  }

  public on<K extends MESSAGE_KIND>(
    event: K,
    cb: (data: MessageKindToTypeMap[K]) => void,
  ) {
    return this.bus.on(event, cb);
  }

  public off<K extends MESSAGE_KIND>(
    event: K,
    cb: (data: MessageKindToTypeMap[K]) => void,
  ) {
    return this.bus.off(event, cb);
  }

  public once<K extends MESSAGE_KIND>(
    event: K,
    cb: (data: MessageKindToTypeMap[K]) => void,
  ) {
    return this.bus.once(event, cb);
  }

  private handleMessage(event: MessageEvent<AvailableMessages>) {
    if (this.allowedOrigins.includes(event.origin) !== true) {
      log.warn(
        `Message heard from unknown origin and will be ignored, was: ${event.origin}`,
      );
      return;
    }

    log.info(
      `Heard incoming message: ${event.data.kind}, with data: ${JSON.stringify(event.data.data)}`,
    );

    // Here we react to any messages that need to be handled from within the
    // embed code (currently we don't do anything in particular based on an
    // incoming message before we hand it over)
    switch (event.data.kind) {
      case MESSAGE_KIND.LOADED: {
        this.bus.emit(event.data.kind, event.data.data);

        if (this.loader !== null) {
          this.loader.remove();
          this.loader = null;
        }

        this.embedSuccessfullyInitialized = true;

        break;
      }

      case MESSAGE_KIND.PAGE_LOADED: {
        log.debug("Reacting to page load, scrolling iFrame into view");

        this.iframe.scrollIntoView({ behavior: "instant", block: "start" });

        this.bus.emit(event.data.kind, event.data.data);

        break;
      }

      case MESSAGE_KIND.SCROLL_INTO_VIEW: {
        const { offsetTop } = event.data.data;

        log.debug(
          `Reacting to scroll into view, scrolling host to iFrame offset ${offsetTop}`,
        );

        const iframeHeight = this.iframe.getBoundingClientRect().height;
        const previousScrollMargin = this.iframe.style.scrollMarginTop;
        this.iframe.style.scrollMarginTop = `${iframeHeight - 2 * offsetTop}px`;
        this.iframe.scrollIntoView({ behavior: "smooth", block: "center" });
        this.iframe.style.scrollMarginTop = previousScrollMargin;

        this.bus.emit(event.data.kind, event.data.data);

        break;
      }

      case MESSAGE_KIND.WINDOW_DIMENSION_CHANGE: {
        const height = event.data.data.bounds.height;

        log.debug(
          `Reacting to dimensions change of iFrame element, setting height to ${height}`,
        );

        this.iframe.height = `${height}px`;
        this.bus.emit(event.data.kind, event.data.data);
        break;
      }

      // Remaining known kinds just forward to subscribers; the runtime check
      // guards against malformed messages whose kind is outside the enum.
      default: {
        if (Object.values(MESSAGE_KIND).includes(event.data.kind)) {
          this.bus.emit(event.data.kind, event.data.data);
        } else {
          log.warn(
            `Received an unknown kind of message, was: ${JSON.stringify(event.data)}`,
          );
        }
      }
    }
  }
}
