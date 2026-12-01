
/*
 * VOLKSWAGEN UK ORDER TRACKER
 *
 * Automatic GTI / R / VW accent colours
 * Neutral charcoal background
 * Dynamic configured vehicle image
 * Eight evenly spaced progress pills
 *
 * Designed for a medium Scriptable iPhone widget.
 */

const BASE_URL = "https://www.volkswagen.co.uk";
const TOKEN_KEY = "vw_tracker_brochure_identifier";

const COLORS = {
  backgroundTop: "#17191E",
  backgroundBottom: "#0B0D11",
  panel: "#252932",
  gtiRed: "#E31B23",
  rBlue: "#1B55A5",
  vwBlue: "#00B0F0",
  white: "#FFFFFF",
  secondary: "#CBD1DA",
  muted: "#98A2AF",
  inactive: "#353B45"
};

const STAGE_LABELS = [
  "Order placed",
  "With factory",
  "Build confirmed",
  "In production",
  "Built",
  "In transit",
  "Arrived in UK",
  "With retailer"
];

const LAYOUT = {
  topPadding: 9,
  sidePadding: 14,
  bottomPadding: 9,
  carWidth: 170,
  carHeight: 66,
  pillWidth: 26,
  pillHeight: 7,
  modelFont: 20,
  trimFont: 12,
  stageNumberFont: 11,
  stageNameFont: 10
};

const fm = FileManager.local();
const cacheDirectory = fm.joinPath(
  fm.documentsDirectory(),
  "VWOrderTracker"
);

if (!fm.fileExists(cacheDirectory)) {
  fm.createDirectory(cacheDirectory, true);
}

// ========================================
// GENERAL HELPERS
// ========================================

function color(hex) {
  return new Color(hex);
}

function text(stack, value, size, hex, bold = false) {
  const item = stack.addText(String(value ?? ""));

  item.font = bold
    ? Font.boldSystemFont(size)
    : Font.systemFont(size);

  item.textColor = color(hex);
  item.lineLimit = 1;
  item.minimumScaleFactor = 0.6;

  return item;
}

function formatUKDate(value) {
  if (!value) return "Not confirmed";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not confirmed";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/London"
  }).format(date);
}

function isoWeek(value) {
  if (!value) return "—";

  const original = new Date(value);

  if (Number.isNaN(original.getTime())) {
    return "—";
  }

  const date = new Date(Date.UTC(
    original.getUTCFullYear(),
    original.getUTCMonth(),
    original.getUTCDate()
  ));

  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);

  const year = date.getUTCFullYear();
  const yearStart = new Date(Date.UTC(year, 0, 1));

  const week = Math.ceil(
    (((date - yearStart) / 86400000) + 1) / 7
  );

  return `${String(week).padStart(2, "0")}/${year}`;
}

// ========================================
// AUTOMATIC VEHICLE COLOUR THEME
// ========================================

function getVehicleTheme(data) {
  const derivative = data?.derivative ?? {};
  const configured =
    data?.configuration?.derivative ?? {};

  const descriptions = [
    derivative.model?.title,
    derivative.model?.name,
    derivative.trim?.title,
    derivative.trim?.name,
    derivative.title,
    derivative.name,
    configured.title,
    configured.name,
    configured.trim?.title,
    configured.trim?.name
  ];

  const description = descriptions
    .filter(value => typeof value === "string")
    .join(" ")
    .toUpperCase();

  // GTI always gets red.
  if (/\bGTI\b/.test(description)) {
    return {
      type: "GTI",
      accent: COLORS.gtiRed
    };
  }

  // Remove R-Line references before
  // checking for a genuine R model.
  const withoutRLine = description.replace(
    /\bR[\s-]*LINE\b/g,
    " "
  );

  if (/\bR\b/.test(withoutRLine)) {
    return {
      type: "R",
      accent: COLORS.rBlue
    };
  }

  // Everything else uses standard VW blue.
  return {
    type: "VW",
    accent: COLORS.vwBlue
  };
}

// ========================================
// ORDER STAGES
// ========================================

function getStage(status, buildDate) {
  if (status === undefined || status === null) {
    return 0;
  }

  const code = Number(status);

  switch (code) {
    case 0:
      return 1;

    case 10:
      return 2;

    case 20: {
      if (!buildDate) return 3;

      const date = new Date(buildDate);

      if (Number.isNaN(date.getTime())) {
        return 3;
      }

      return date.getTime() > Date.now() ? 3 : 4;
    }

    case 30:
    case 36:
    case 38:
      return 5;

    case 39:
      return 6;

    case 40:
    case 50:
      return 7;

    case 60:
      return 8;

    default:
      return 0;
  }
}

function getMessage(stage, model, retailer) {
  switch (stage) {
    case 1:
      return `Congratulations on ordering your new ${model}`;

    case 2:
      return "Exciting news! Your order is with our factory";

    case 3:
      return `Your ${model} build date has been confirmed`;

    case 4:
      return `Our team is building your ${model}`;

    case 5:
      return `Your ${model} has been built`;

    case 6:
      return `Your ${model} is on its way from our factory`;

    case 7:
      return `Your ${model} has arrived in the UK`;

    case 8:
      return `Your ${model} is heading to ${retailer}`;

    default:
      return "Waiting for Volkswagen tracking information";
  }
}

// ========================================
// BACKGROUND
// ========================================

function createBackground() {
  const gradient = new LinearGradient();

  gradient.locations = [0, 1];

  gradient.colors = [
    color(COLORS.backgroundTop),
    color(COLORS.backgroundBottom)
  ];

  return gradient;
}

// ========================================
// DYNAMIC VEHICLE IMAGE
// ========================================

function getVehicleImageUrl(data) {
  const images = data?.configuration?.images;

  if (!Array.isArray(images)) {
    return null;
  }

  const preferredViews = [
    "exterior-side",
    "exterior-side-right",
    "exterior-front"
  ];

  for (const view of preferredViews) {
    const match = images.find(image =>
      (image.rel === view || image.title === view) &&
      typeof image.uri === "string" &&
      image.uri.length > 0
    );

    if (match) {
      return match.uri;
    }
  }

  return null;
}

// ========================================
// IMAGE CACHE
// ========================================

function hashString(value, seed) {
  let hash = seed >>> 0;

  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0)
    .toString(16)
    .padStart(8, "0");
}

function imageCachePath(url) {
  const key =
    hashString(url, 2166136261) +
    hashString(url, 2246822519);

  return fm.joinPath(
    cacheDirectory,
    `car-${key}.png`
  );
}

async function loadVehicleImage(data) {
  const url = getVehicleImageUrl(data);

  if (!url) {
    console.warn("No configured vehicle image found");
    return null;
  }

  if (!/^https:\/\/imagecom\.volkswagen\.co\.uk\//i.test(url)) {
    console.warn("Unexpected vehicle image host");
    return null;
  }

  const cachePath = imageCachePath(url);

  if (fm.fileExists(cachePath)) {
    try {
      return fm.readImage(cachePath);
    } catch (error) {
      console.warn("Cached image unreadable");
    }
  }

  try {
    const request = new Request(url);
    request.timeoutInterval = 25;

    const image = await request.loadImage();

    if (request.response?.statusCode !== 200) {
      throw new Error(
        `Image HTTP ${request.response?.statusCode}`
      );
    }

    fm.writeImage(cachePath, image);
    return image;

  } catch (error) {
    console.warn("Vehicle image unavailable: " + error);
    return null;
  }
}

// ========================================
// VEHICLE DISPLAY
// ========================================

function addVehiclePlaceholder(parent, theme) {
  const panel = parent.addStack();

  panel.size = new Size(80, 56);
  panel.backgroundColor = color(COLORS.panel);
  panel.cornerRadius = 9;

  panel.layoutVertically();
  panel.centerAlignContent();
  panel.addSpacer();

  const label = panel.addText("VW");
  label.font = Font.boldSystemFont(17);
  label.textColor = color(COLORS.white);
  label.centerAlignText();

  const subtitle = panel.addText("TRACKER");
  subtitle.font = Font.boldSystemFont(8);
  subtitle.textColor = color(theme.accent);
  subtitle.centerAlignText();

  panel.addSpacer();
}

function addVehicleImage(parent, carImage, theme) {
  if (!carImage) {
    addVehiclePlaceholder(parent, theme);
    return;
  }

  const container = parent.addStack();

  container.size = new Size(
    LAYOUT.carWidth,
    LAYOUT.carHeight
  );

  container.layoutHorizontally();
  container.topAlignContent();

  const image = container.addImage(carImage);

  image.imageSize = new Size(
    LAYOUT.carWidth,
    LAYOUT.carHeight
  );

  image.applyFittingContentMode();
}

// ========================================
// PROGRESS PILLS
// ========================================

function addProgressPills(widget, stage, theme) {
  const row = widget.addStack();
  row.layoutHorizontally();

  for (let i = 0; i < 8; i++) {
    const pill = row.addStack();

    pill.size = new Size(
      LAYOUT.pillWidth,
      LAYOUT.pillHeight
    );

    pill.cornerRadius = LAYOUT.pillHeight / 2;

    pill.backgroundColor = color(
      i < stage
        ? theme.accent
        : COLORS.inactive
    );

    if (i < 7) {
      row.addSpacer();
    }
  }
}

// ========================================
// BUILD WIDGET
// ========================================

function buildWidget(
  data,
  carImage,
  errorMessage = null
) {
  const widget = new ListWidget();

  widget.backgroundGradient = createBackground();

  widget.setPadding(
    LAYOUT.topPadding,
    LAYOUT.sidePadding,
    LAYOUT.bottomPadding,
    LAYOUT.sidePadding
  );

  const order = data?.order ?? {};
  const derivative = data?.derivative ?? {};
  const theme = getVehicleTheme(data);

  const model =
    derivative.model?.title ||
    derivative.model?.name ||
    derivative.title ||
    "Volkswagen";

  const modelTitle =
    derivative.model?.title ||
    derivative.model?.name ||
    "YOUR VOLKSWAGEN";

  const trim =
    derivative.trim?.title ||
    derivative.trim?.name ||
    "VOLKSWAGEN";

  const retailer =
    data?.retailer?.name ||
    "your retailer";

  const buildDate = order.buildDate;
  const stage = getStage(order.orderStatus, buildDate);

  const stageName = stage
    ? STAGE_LABELS[stage - 1]
    : "Status unavailable";

  // HEADER
  const header = widget.addStack();

  header.layoutHorizontally();
  header.topAlignContent();

  const left = header.addStack();
  left.layoutVertically();

  text(
    left,
    "VOLKSWAGEN",
    9,
    COLORS.muted,
    true
  );

  left.addSpacer(2);

  const modelText = text(
    left,
    String(modelTitle).toUpperCase(),
    LAYOUT.modelFont,
    COLORS.white,
    true
  );

  modelText.minimumScaleFactor = 0.6;
  left.addSpacer(1);

  const trimText = text(
    left,
    String(trim).toUpperCase(),
    LAYOUT.trimFont,
    COLORS.secondary,
    true
  );

  trimText.minimumScaleFactor = 0.6;

  // Stage directly beneath the trim.
  left.addSpacer(3);

  const stageNumber = stage
    ? `STAGE ${stage} OF 8`
    : "ORDER TRACKING";

  text(
    left,
    stageNumber,
    LAYOUT.stageNumberFont,
    theme.accent,
    true
  );

  left.addSpacer(1);

  text(
    left,
    stageName.toUpperCase(),
    LAYOUT.stageNameFont,
    theme.accent,
    true
  );

  // Image in the upper-right corner.
  header.addSpacer();

  addVehicleImage(header, carImage, theme);

  widget.addSpacer(3);

  // PROGRESS PILLS
  addProgressPills(widget, stage, theme);

  widget.addSpacer(5);

  // STATUS MESSAGE
  const message =
    errorMessage ||
    getMessage(stage, model, retailer);

  const messageText = widget.addText(message);

  messageText.font = Font.mediumSystemFont(10);
  messageText.textColor = color(COLORS.secondary);
  messageText.lineLimit = 1;
  messageText.minimumScaleFactor = 0.7;

  widget.addSpacer();

  // BUILD DATE AND WEEK
  const info = widget.addStack();
  info.layoutHorizontally();

  const dateColumn = info.addStack();
  dateColumn.layoutVertically();

  text(dateColumn, "BUILD DATE", 8, COLORS.muted, true);
  dateColumn.addSpacer(2);

  text(
    dateColumn,
    formatUKDate(buildDate),
    11,
    COLORS.white,
    true
  );

  info.addSpacer();

  const weekColumn = info.addStack();
  weekColumn.layoutVertically();

  text(weekColumn, "BUILD WEEK", 8, COLORS.muted, true);
  weekColumn.addSpacer(2);

  text(
    weekColumn,
    isoWeek(buildDate),
    11,
    COLORS.white,
    true
  );

  widget.addSpacer(4);

  // FOOTER
  const footer = widget.addStack();

  footer.layoutHorizontally();
  footer.centerAlignContent();

  text(
    footer,
    "VW ORDER TRACKER",
    8,
    COLORS.muted,
    true
  );

  footer.addSpacer();

  const updated = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/London"
  }).format(new Date());

  text(
    footer,
    `Updated ${updated}`,
    8,
    COLORS.muted
  );

  widget.refreshAfterDate = new Date(
    Date.now() + 30 * 60 * 1000
  );

  return widget;
}

// ========================================
// SECURE ORDER IDENTIFIER
// ========================================

async function getIdentifier() {
  if (Keychain.contains(TOKEN_KEY)) {
    return Keychain.get(TOKEN_KEY);
  }

  if (config.runsInWidget) {
    throw new Error(
      "Open Scriptable to configure the tracker"
    );
  }

  const alert = new Alert();

  alert.title = "Volkswagen Tracker Setup";

  alert.message =
    "Paste the encrypted identifier from " +
    "your private Volkswagen brochure link.";

  alert.addTextField("Encrypted identifier");
  alert.addAction("Save");
  alert.addCancelAction("Cancel");

  const choice = await alert.present();

  if (choice === -1) {
    throw new Error("Setup cancelled");
  }

  const identifier =
    alert.textFieldValue(0).trim();

  if (!identifier) {
    throw new Error("No identifier entered");
  }

  Keychain.set(TOKEN_KEY, identifier);

  return identifier;
}

// ========================================
// EMAIL-FREE VOLKSWAGEN ORDER API
// ========================================

async function loadOrder(identifier) {
  const url =
    `${BASE_URL}/api/owners-brochure/1.0/load/order/` +
    identifier;

  const request = new Request(url);

  request.method = "POST";

  request.headers = {
    "Accept": "application/json, text/plain, */*",
    "Content-Type": "application/json"
  };

  request.body = "{}";
  request.timeoutInterval = 20;

  const data = await request.loadJSON();
  const status = request.response?.statusCode;

  if (status !== 200) {
    throw new Error(
      `Volkswagen returned HTTP ${status}`
    );
  }

  if (
    !data ||
    typeof data.order !== "object" ||
    !data.order
  ) {
    throw new Error(
      "Volkswagen returned no order information"
    );
  }

  return data;
}

// ========================================
// MAIN
// ========================================

let widget;

try {
  const identifier = await getIdentifier();
  const data = await loadOrder(identifier);

  console.log(
    "Vehicle theme selected: " +
    getVehicleTheme(data).type
  );

  const carImage = await loadVehicleImage(data);

  widget = buildWidget(data, carImage);

} catch (error) {
  console.error(String(error));

  widget = buildWidget(
    null,
    null,
    `Unable to update: ${error.message || error}`
  );
}

Script.setWidget(widget);

if (!config.runsInWidget) {
  await widget.presentMedium();
}

Script.complete();
