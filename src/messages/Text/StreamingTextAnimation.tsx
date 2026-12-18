import { FC, useEffect, useRef, useState } from "react";
import { CSSTransition } from "react-transition-group";
import classes from "./StreamingTextAnimation.module.css";
import { IStreamingMessage } from "../types";

interface StreamingTextAnimationProps {
	content: string[]; // text chunks
	onTextUpdate: (newText: string) => void;
	onTypingTextUpdate?: (text: string) => void;
	renderTypingText?: boolean;
	onSetMessageAnimated?: (
		messageId: string,
		animationState: IStreamingMessage["animationState"],
	) => void;
	messageId: string;
	animationState: IStreamingMessage["animationState"];
	finishReason: string | undefined;
}

/**
 * Calculate a typing speed based on the length of the text
 */
const getTypingSpeed = (text: string) => {
	const baseSpeed = 5; // Fastest speed (ms per character)
	const maxSpeed = 20; // Slowest speed (ms per character)
	const speed = maxSpeed - Math.min(maxSpeed - baseSpeed, text.length / 10);
	return speed;
};

/**
 * Calculate how long the CSSTransition should last
 */
const getTransitionTimeout = (text: string) => {
	const typingSpeed = getTypingSpeed(text);
	const totalDuration = text.length * typingSpeed;
	// buffer to avoid abrupt finishing
	return Math.max(500, totalDuration + 200);
};

const MARKDOWN_PREVIEW_INTERVAL = 50;

const StreamingTextAnimation: FC<StreamingTextAnimationProps> = ({
	content,
	onTextUpdate,
	onTypingTextUpdate,
	renderTypingText = true,
	onSetMessageAnimated,
	messageId,
	animationState,
	finishReason,
}) => {
	const [currentAnimatedText, setCurrentAnimatedText] = useState("");
	const [typingProgress, setTypingProgress] = useState(0);
	const [animationQueue, setAnimationQueue] = useState<string[]>([]);
	const [lastAnimatedIndex, setLastAnimatedIndex] = useState<number | null>(null);
	const [animationComplete, setAnimationComplete] = useState(false);

	const nodeRef = useRef(null);
	const completedMessageId = useRef<string | null>(null);
	const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const latestTypingProgress = useRef(0);

	useEffect(
		() => () => {
			if (previewTimer.current !== null) clearTimeout(previewTimer.current);
			previewTimer.current = null;
		},
		[],
	);

	/**
	 * Whenever `content` changes, queue up any new chunks that haven't been animated yet.
	 */
	useEffect(() => {
		const startIndex = lastAnimatedIndex === null ? 0 : lastAnimatedIndex + 1;
		if (startIndex < content.length) {
			setAnimationQueue(previous => {
				const next = content.slice(startIndex);
				return previous.length === next.length &&
					previous.every((chunk, index) => chunk === next[index])
					? previous
					: next;
			});
		}
	}, [content, lastAnimatedIndex]);

	/**
	 * If there's something in the queue, pick up the next chunk.
	 */
	useEffect(() => {
		if (animationQueue.length === 0) return;

		// An empty chunk has nothing to type. Finish it at once: the typing effect below
		// skips empty text, so the chunk would never complete and the message would never
		// report "done" (CGY-54183).
		if (animationQueue[0] === "") {
			if (!animationComplete) setAnimationComplete(true);
			return;
		}

		if (currentAnimatedText === animationQueue[0]) return;

		setCurrentAnimatedText(animationQueue[0]);
	}, [animationQueue, currentAnimatedText, animationComplete]);

	/**
	 * Type out `currentAnimatedText` one character at a time.
	 */
	useEffect(() => {
		if (!currentAnimatedText) return;

		// If we've typed the whole chunk, mark as complete
		if (typingProgress >= currentAnimatedText.length) {
			setAnimationComplete(true);
			setTypingProgress(0);
			return;
		}

		const timer = setTimeout(() => {
			setTypingProgress(prev => prev + 1);
		}, getTypingSpeed(currentAnimatedText));

		return () => clearTimeout(timer);
	}, [currentAnimatedText, typingProgress]);

	useEffect(() => {
		if (!currentAnimatedText || typingProgress === 0 || !onTypingTextUpdate) return;

		latestTypingProgress.current = typingProgress;
		if (previewTimer.current !== null) return;

		previewTimer.current = setTimeout(() => {
			previewTimer.current = null;
			onTypingTextUpdate(currentAnimatedText.slice(0, latestTypingProgress.current));
		}, MARKDOWN_PREVIEW_INTERVAL);
	}, [currentAnimatedText, typingProgress, onTypingTextUpdate]);

	/**
	 * When the current animation is complete:
	 *   1. Send the chunk up to `onTextUpdate`.
	 *   2. Move on to the next chunk in the queue (if any).
	 */
	useEffect(() => {
		if (!animationComplete) return;

		if (previewTimer.current !== null) clearTimeout(previewTimer.current);
		previewTimer.current = null;
		onTextUpdate(currentAnimatedText);
		onTypingTextUpdate?.("");

		// Reset & proceed to the next chunk
		setCurrentAnimatedText("");
		setAnimationQueue(prev => prev.slice(1));
		setLastAnimatedIndex(prev => (prev === null ? 0 : prev + 1));
		setAnimationComplete(false);
	}, [animationComplete, currentAnimatedText, onTextUpdate, onTypingTextUpdate]);

	useEffect(() => {
		if (
			!finishReason ||
			animationState === "exited" ||
			animationState === "done" ||
			!onSetMessageAnimated ||
			lastAnimatedIndex !== content.length - 1 ||
			animationQueue.length > 0 ||
			currentAnimatedText ||
			animationComplete ||
			completedMessageId.current === messageId
		) {
			return;
		}

		completedMessageId.current = messageId;
		onSetMessageAnimated(messageId, "done");
	}, [
		finishReason,
		animationState,
		onSetMessageAnimated,
		lastAnimatedIndex,
		content.length,
		animationQueue.length,
		currentAnimatedText,
		animationComplete,
		messageId,
	]);

	//cleanup side effect on unmount set as fully animated
	useEffect(() => {
		return () => {
			if (onSetMessageAnimated) onSetMessageAnimated(messageId, "exited");
		};
	}, [messageId, onSetMessageAnimated]);

	/**
	 * Render the "typing in progress" chunk as it appears.
	 */
	return (
		<CSSTransition
			nodeRef={nodeRef}
			in={!!currentAnimatedText}
			timeout={getTransitionTimeout(currentAnimatedText)}
			classNames={{
				enter: classes["typewriter-enter"],
				enterActive: classes["typewriter-enter-active"],
				enterDone: classes["typewriter-enter-done"],
				exit: classes["typewriter-exit"],
				exitActive: classes["typewriter-exit-active"],
			}}
			onEntered={() => setAnimationComplete(true)}
			unmountOnExit
		>
			<span ref={nodeRef} className={classes.typingText}>
				{renderTypingText && currentAnimatedText.slice(0, typingProgress)}
			</span>
		</CSSTransition>
	);
};

export default StreamingTextAnimation;
