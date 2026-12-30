import { fireEvent, render, screen, act } from "@testing-library/react";
import { it, describe, expect, vi, afterEach } from "vitest";
import Message from "src/messages/Message";
import singleDate from "test/fixtures/datepicker/singleDate.json";
import { IMessage } from "@cognigy/socket-client";

// The calendar dialog is portaled to <body> so that a consumer's stacking context (for example
// the Interaction Panel's `isolate`) cannot trap it under floating tooltips. These tests pin the
// portal and the box it covers. Stacking order itself needs a real browser and is checked by hand.

const messageSingleDate = singleDate as unknown as IMessage;

const rect = (box: { top: number; left: number; width: number; height: number }) =>
	({
		...box,
		right: box.left + box.width,
		bottom: box.top + box.height,
		x: box.left,
		y: box.top,
		toJSON: () => ({}),
	}) as DOMRect;

const setGeometry = (
	element: Element,
	geometry: Partial<Record<"clientTop" | "clientLeft" | "clientWidth" | "clientHeight", number>>,
) => {
	for (const [key, value] of Object.entries(geometry)) {
		Object.defineProperty(element, key, { configurable: true, writable: true, value });
	}
};

// jsdom has no layout and no offsetParent, so the containing block is stubbed per test.
const stubContainingBlock = (
	anchor: HTMLElement,
	block: {
		box: DOMRect;
		clientTop: number;
		clientLeft: number;
		clientWidth: number;
		clientHeight: number;
	},
) => {
	const containingBlock = document.createElement("section");
	const geometry = {
		clientTop: block.clientTop,
		clientLeft: block.clientLeft,
		clientWidth: block.clientWidth,
		clientHeight: block.clientHeight,
	};
	setGeometry(containingBlock, geometry);
	containingBlock.getBoundingClientRect = () => block.box;
	Object.defineProperty(anchor, "offsetParent", { configurable: true, value: containingBlock });
	return containingBlock;
};

const openDialog = async () => {
	fireEvent.click(screen.getByTestId("button-open"));
	return screen.findByRole("dialog");
};

describe("Datepicker dialog portal", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("renders the open dialog under document.body, outside the message", async () => {
		const { getByTestId, queryByRole } = render(<Message message={messageSingleDate} />);
		const message = getByTestId("datepicker-message");

		expect(queryByRole("dialog")).not.toBeInTheDocument();

		const dialog = await openDialog();

		expect(dialog.parentElement).toBe(document.body);
		expect(message.contains(dialog)).toBe(false);
	});

	it("removes the dialog from the DOM when it closes", async () => {
		const { getByTestId, queryByRole } = render(<Message message={messageSingleDate} />);
		await openDialog();

		fireEvent.click(getByTestId("button-close"));

		expect(queryByRole("dialog")).not.toBeInTheDocument();
		expect(getByTestId("button-open")).toHaveFocus();
	});

	it("covers the containing block the dialog would have had in place", async () => {
		const { getByTestId } = render(<Message message={messageSingleDate} />);
		stubContainingBlock(getByTestId("datepicker-message"), {
			box: rect({ top: 100, left: 40, width: 300, height: 500 }),
			clientTop: 2,
			clientLeft: 3,
			clientWidth: 296,
			clientHeight: 496,
		});

		const dialog = await openDialog();

		expect(dialog.style.position).toBe("fixed");
		expect(dialog.style.top).toBe("102px");
		expect(dialog.style.left).toBe("43px");
		expect(dialog.style.width).toBe("296px");
		expect(dialog.style.height).toBe("496px");
	});

	it("falls back to the viewport when the message has no positioned ancestor", async () => {
		const { getByTestId } = render(<Message message={messageSingleDate} />);
		const message = getByTestId("datepicker-message");
		Object.defineProperty(message, "offsetParent", {
			configurable: true,
			value: document.body,
		});
		Object.defineProperty(window, "innerWidth", { configurable: true, value: 800 });
		Object.defineProperty(window, "innerHeight", { configurable: true, value: 600 });

		const dialog = await openDialog();

		expect(dialog.style.position).toBe("fixed");
		expect(dialog.style.top).toBe("0px");
		expect(dialog.style.left).toBe("0px");
		expect(dialog.style.width).toBe("800px");
		expect(dialog.style.height).toBe("600px");
	});

	it("follows resize and scroll while open", async () => {
		const { getByTestId } = render(<Message message={messageSingleDate} />);
		const block = stubContainingBlock(getByTestId("datepicker-message"), {
			box: rect({ top: 100, left: 40, width: 300, height: 500 }),
			clientTop: 0,
			clientLeft: 0,
			clientWidth: 300,
			clientHeight: 500,
		});
		const dialog = await openDialog();

		block.getBoundingClientRect = () => rect({ top: 20, left: 60, width: 400, height: 450 });
		setGeometry(block, { clientWidth: 400, clientHeight: 450 });
		act(() => {
			window.dispatchEvent(new Event("resize"));
		});
		expect(dialog.style.top).toBe("20px");
		expect(dialog.style.left).toBe("60px");
		expect(dialog.style.width).toBe("400px");

		block.getBoundingClientRect = () => rect({ top: -80, left: 60, width: 400, height: 450 });
		act(() => {
			document.dispatchEvent(new Event("scroll"));
		});
		expect(dialog.style.top).toBe("-80px");
	});

	it("stops measuring once closed", async () => {
		const removeSpy = vi.spyOn(window, "removeEventListener");
		const { getByTestId } = render(<Message message={messageSingleDate} />);
		await openDialog();

		fireEvent.click(getByTestId("button-close"));

		expect(removeSpy).toHaveBeenCalledWith("resize", expect.any(Function));
		expect(removeSpy).toHaveBeenCalledWith("scroll", expect.any(Function), true);
	});
});
