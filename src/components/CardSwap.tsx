"use client";

// Adapted from React Bits CardSwap (https://www.reactbits.dev/components/card-swap, MIT).
// Cosmetic changes for the stories stack: cards sit lower, smaller and blurrier per depth
// instead of fanning diagonally, and the front card dives straight to the back slot.

import {
  Children,
  type CSSProperties,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
  cloneElement,
  createRef,
  forwardRef,
  isValidElement,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import gsap from "gsap";
import "./CardSwap.css";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export type CardProps = HTMLAttributes<HTMLDivElement> & { customClass?: string };

export const Card = forwardRef<HTMLDivElement, CardProps>(({ customClass, ...rest }, ref) => (
  <div ref={ref} {...rest} className={`card ${customClass ?? ""} ${rest.className ?? ""}`.trim()} />
));
Card.displayName = "Card";

type Slot = {
  y: number;
  scale: number;
  blur: number;
  opacity: number;
  zIndex: number;
};

const slotPose = (slot: Slot) => ({
  y: slot.y,
  scale: slot.scale,
  filter: `blur(${slot.blur}px)`,
  opacity: slot.opacity,
});

const placeNow = (el: Element, slot: Slot) =>
  gsap.set(el, {
    x: 0,
    rotateX: 0,
    ...slotPose(slot),
    zIndex: slot.zIndex,
    transformOrigin: "center center",
    force3D: true,
  });

export type CardSwapProps = {
  width?: number | string;
  height?: number | string;
  verticalDistance?: number;
  scaleStep?: number;
  blurStep?: number;
  opacityStep?: number;
  delay?: number;
  duration?: number;
  stagger?: number;
  pauseOnHover?: boolean;
  autoplay?: boolean;
  children?: ReactNode;
};

export function CardSwap({
  width = "100%",
  height = "auto",
  verticalDistance = 20,
  scaleStep = 0.03,
  blurStep = 1.2,
  opacityStep = 0.08,
  delay = 6000,
  duration = 0.9,
  stagger = 0.06,
  pauseOnHover = true,
  autoplay = true,
  children,
}: CardSwapProps) {
  const childArr = useMemo(() => Children.toArray(children), [children]);
  const refs = useMemo(
    () => childArr.map(() => createRef<HTMLDivElement>()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [childArr.length],
  );
  const order = useRef(Array.from({ length: childArr.length }, (_, i) => i));
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const intervalRef = useRef<number | undefined>(undefined);
  const container = useRef<HTMLDivElement>(null);
  const [stackHeight, setStackHeight] = useState(0);
  const [cardMinHeight, setCardMinHeight] = useState<number | null>(null);

  useIsomorphicLayoutEffect(() => {
    const total = refs.length;
    if (total === 0) return;

    const makeSlot = (i: number): Slot => ({
      y: i * verticalDistance,
      scale: 1 - i * scaleStep,
      blur: i * blurStep,
      opacity: 1 - i * opacityStep,
      zIndex: total - i,
    });

    refs.forEach((r, i) => {
      if (r.current) placeNow(r.current, makeSlot(i));
    });

    const measure = () => {
      const tallest = Math.max(...refs.map((r) => r.current?.offsetHeight ?? 0));
      if (tallest > 0) {
        setCardMinHeight((prev) => (prev === tallest ? prev : tallest));
      }
      setStackHeight(tallest + Math.max(0, total - 1) * verticalDistance);
    };
    measure();
    const observer = new ResizeObserver(measure);
    refs.forEach((r) => {
      if (r.current) observer.observe(r.current);
    });

    const swap = () => {
      if (order.current.length < 2) return;
      const [front, ...rest] = order.current;
      const elFront = refs[front].current;
      if (!elFront) return;

      const tl = gsap.timeline();
      tlRef.current = tl;
      const backSlot = makeSlot(total - 1);
      const flipDuration = 0.28;
      const flipAt = duration - 0.05;

      // keep the leaving card on top while it travels down over the stack
      tl.set(elFront, { zIndex: total + 1 }, 0);
      tl.to(elFront, { y: backSlot.y, duration, ease: "power2.inOut" }, 0);
      tl.to(elFront, { scale: 1.035, duration: duration * 0.45, ease: "power1.out" }, 0);
      tl.to(elFront, { scale: 1, duration: duration * 0.55, ease: "power2.in" }, duration * 0.45);
      tl.fromTo(
        elFront,
        { boxShadow: "0 0 0 0 rgba(0, 0, 0, 0)" },
        {
          boxShadow: "0 18px 28px -14px rgba(0, 0, 0, 0.6)",
          duration: duration * 0.45,
          ease: "power1.out",
        },
        0,
      );
      tl.to(
        elFront,
        { boxShadow: "0 0 0 0 rgba(0, 0, 0, 0)", duration: duration * 0.4, ease: "power1.in" },
        duration * 0.6,
      );

      rest.forEach((idx, i) => {
        const el = refs[idx].current;
        if (!el) return;
        const slot = makeSlot(i);
        tl.set(el, { zIndex: slot.zIndex }, 0);
        tl.to(el, { ...slotPose(slot), duration, ease: "power2.inOut" }, i * stagger);
      });

      // flip edge-on at the bottom so it can slip behind the stack unseen,
      // then unfold into the back slot
      tl.to(elFront, { rotateX: 90, duration: flipDuration, ease: "power2.in" }, flipAt);
      tl.call(
        () => {
          gsap.set(elFront, {
            ...slotPose(backSlot),
            zIndex: backSlot.zIndex,
            boxShadow: "none",
          });
        },
        undefined,
        flipAt + flipDuration,
      );
      tl.to(
        elFront,
        { rotateX: 0, duration: flipDuration, ease: "power2.out" },
        flipAt + flipDuration,
      );
      tl.call(() => {
        order.current = [...rest, front];
      });
    };

    if (autoplay && total > 1) {
      intervalRef.current = window.setInterval(swap, delay);
    }

    const node = container.current;
    const pause = () => {
      tlRef.current?.pause();
      window.clearInterval(intervalRef.current);
    };
    const resume = () => {
      tlRef.current?.play();
      if (autoplay && total > 1) {
        intervalRef.current = window.setInterval(swap, delay);
      }
    };
    if (pauseOnHover && node) {
      node.addEventListener("mouseenter", pause);
      node.addEventListener("mouseleave", resume);
    }

    return () => {
      if (node) {
        node.removeEventListener("mouseenter", pause);
        node.removeEventListener("mouseleave", resume);
      }
      window.clearInterval(intervalRef.current);
      tlRef.current?.kill();
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    verticalDistance,
    scaleStep,
    blurStep,
    opacityStep,
    delay,
    duration,
    stagger,
    pauseOnHover,
    autoplay,
    refs.length,
  ]);

  const rendered = childArr.map((child, i) => {
    if (!isValidElement<{ style?: CSSProperties }>(child)) return child;
    return cloneElement(child as ReactElement<{ style?: CSSProperties; ref?: Ref<HTMLDivElement> }>, {
      key: i,
      ref: refs[i],
      style: {
        width,
        height,
        minHeight: cardMinHeight ?? undefined,
        ...(child.props.style ?? {}),
      },
    });
  });

  return (
    <div
      ref={container}
      className="card-swap-container"
      style={{ width, height: stackHeight > 0 ? stackHeight : undefined }}
    >
      {rendered}
    </div>
  );
}

export default CardSwap;
