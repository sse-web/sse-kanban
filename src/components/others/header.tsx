import { useRotate } from "@/hooks/useRotate";
import "../../style/main-header.css";
import { useScroll } from "@/hooks/useScroll";

interface HeaderProps {
  scClassName?: string;
  wiScClassname?: string;
}

export default function ({
  scClassName = "css-1lx93y4",
  wiScClassname = "css-11avmkz",
}: HeaderProps) {
  const transform = useRotate();
  const { isScrolled } = useScroll();

  return (
    <header
      className={isScrolled ? scClassName : wiScClassname}
      // className="css-11avmkz"
      style={
        {
          "--Paper-shadow": "var(--shadows-4)",
          "--Paper-overlay": "var(--overlays-4)",
        } as React.CSSProperties
      }
    >
      <div
        className="css-1p6cmv5"
        style={
          {
            "--Paper-shadow": "var(--shadows-0)",
            "--Paper-overlay": "var(--overlays-0)",
          } as React.CSSProperties
        }
      >
        <div className="MuiAlert-icon css-gjavzr">
          <svg
            className="MuiSvgIcon-root MuiSvgIcon-fontSizeMedium css-mz9m0q"
            focusable="false"
            aria-hidden="true"
            viewBox="0 0 24 24"
          >
            <path
              fill="currentColor"
              fillRule="evenodd"
              d="M22 12c0 5.523-4.477 10-10 10S2 17.523 2 12S6.477 2 12 2s10 4.477 10 10m-10 5.75a.75.75 0 0 0 .75-.75v-6a.75.75 0 0 0-1.5 0v6c0 .414.336.75.75.75M12 7a1 1 0 1 1 0 2a1 1 0 0 1 0-2"
              clipRule="evenodd"
            ></path>
          </svg>
        </div>
        <div className="MuiAlert-message css-127h8j3">
          This is an info Alert.
        </div>
      </div>

      <div className="css-1lquw9y">
        <a
          href="/"
          aria-label="Logo"
          data-discover="true"
          className="css-7jky3n"
        >
          {/* SSE World */}
          <svg
            width="100%"
            height="100%"
            viewBox="0 0 512 512"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient
                id="_r_fo_-1"
                x1="152"
                y1="167.79"
                x2="65.523"
                y2="259.624"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="var(--palette-primary-dark)"></stop>
                <stop offset="1" stopColor="var(--palette-primary-main)"></stop>
              </linearGradient>
              <linearGradient
                id="_r_fo_-2"
                x1="86"
                y1="128"
                x2="86"
                y2="384"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="var(--palette-primary-light)"></stop>
                <stop offset="1" stopColor="var(--palette-primary-main)"></stop>
              </linearGradient>
              <linearGradient
                id="_r_fo_-3"
                x1="402"
                y1="288"
                x2="402"
                y2="384"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="var(--palette-primary-light)"></stop>
                <stop offset="1" stopColor="var(--palette-primary-main)"></stop>
              </linearGradient>
            </defs>
            <path
              fill="url(#_r_fo_-1)"
              d="M86.352 246.358C137.511 214.183 161.836 245.017 183.168 285.573C165.515 317.716 153.837 337.331 148.132 344.418C137.373 357.788 125.636 367.911 111.202 373.752C80.856 388.014 43.132 388.681 14 371.048L86.352 246.358Z"
            ></path>
            <path
              fill="url(#_r_fo_-2)"
              fillRule="evenodd"
              clipRule="evenodd"
              d="M444.31 229.726C398.04 148.77 350.21 72.498 295.267 184.382C287.751 198.766 282.272 226.719 270 226.719V226.577C257.728 226.577 252.251 198.624 244.735 184.24C189.79 72.356 141.96 148.628 95.689 229.584C92.207 235.69 88.862 241.516 86 246.58C192.038 179.453 183.11 382.247 270 383.858V384C356.891 382.389 347.962 179.595 454 246.72C451.139 241.658 447.794 235.832 444.31 229.726Z"
            ></path>
            <path
              fill="url(#_r_fo_-3)"
              fillRule="evenodd"
              clipRule="evenodd"
              d="M450 384C476.509 384 498 362.509 498 336C498 309.491 476.509 288 450 288C423.491 288 402 309.491 402 336C402 362.509 423.491 384 450 384Z"
            ></path>
          </svg>
        </a>
        <div className="css-mxmcl7"></div>
        <div className="css-1vre1hg"></div>{" "}
        <a
          className="MuiTypography-root MuiTypography-inherit MuiLink-root MuiLink-underlineHover css-y74qll"
          href="/faqs"
          data-discover="true"
        >
          Need help?
        </a>
        <button
          className="MuiButtonBase-root MuiIconButton-root MuiIconButton-sizeMedium css-1x0cr0q"
          tabIndex={0}
          role="button"
          aria-label="Settings button"
        >
          <span className="MuiBadge-root css-chz7cr">
            <svg
              className="MuiSvgIcon-root MuiSvgIcon-fontSizeMedium css-mz9m0q"
              focusable="false"
              aria-hidden="true"
              viewBox="0 0 24 24"
            >
              <path
                fill="currentColor"
                fillRule="evenodd"
                d="M14.279 2.152C13.909 2 13.439 2 12.5 2s-1.408 0-1.779.152a2.008 2.008 0 0 0-1.09 1.083c-.094.223-.13.484-.145.863a1.615 1.615 0 0 1-.796 1.353a1.64 1.64 0 0 1-1.579.008c-.338-.178-.583-.276-.825-.308a2.026 2.026 0 0 0-1.49.396c-.318.242-.553.646-1.022 1.453c-.47.807-.704 1.21-.757 1.605c-.07.526.074 1.058.4 1.479c.148.192.357.353.68.555c.477.297.783.803.783 1.361c0 .558-.306 1.064-.782 1.36c-.324.203-.533.364-.682.556a1.99 1.99 0 0 0-.399 1.479c.053.394.287.798.757 1.605c.47.807.704 1.21 1.022 1.453c.424.323.96.465 1.49.396c.242-.032.487-.13.825-.308a1.64 1.64 0 0 1 1.58.008c.486.28.774.795.795 1.353c.015.38.051.64.145.863c.204.49.596.88 1.09 1.083c.37.152.84.152 1.779.152s1.409 0 1.779-.152a2.008 2.008 0 0 0 1.09-1.083c.094-.223.13-.483.145-.863c.02-.558.309-1.074.796-1.353a1.64 1.64 0 0 1 1.579-.008c.338.178.583.276.825.308c.53.07 1.066-.073 1.49-.396c.318-.242.553-.646 1.022-1.453c.47-.807.704-1.21.757-1.605a1.99 1.99 0 0 0-.4-1.479c-.148-.192-.357-.353-.68-.555c-.477-.297-.783-.803-.783-1.361c0-.558.306-1.064.782-1.36c.324-.203.533-.364.682-.556a1.99 1.99 0 0 0 .399-1.479c-.053-.394-.287-.798-.757-1.605c-.47-.807-.704-1.21-1.022-1.453a2.026 2.026 0 0 0-1.49-.396c-.242.032-.487.13-.825.308a1.64 1.64 0 0 1-1.58-.008a1.615 1.615 0 0 1-.795-1.353c-.015-.38-.051-.64-.145-.863a2.007 2.007 0 0 0-1.09-1.083"
                clipRule="evenodd"
                opacity="0.4"
                style={{
                  transform,
                  transformOrigin: "50% 50%",
                  transformBox: "fill-box",
                }}
              ></path>
              <path
                fill="currentColor"
                d="M15.523 12c0 1.657-1.354 3-3.023 3c-1.67 0-3.023-1.343-3.023-3S10.83 9 12.5 9c1.67 0 3.023 1.343 3.023 3"
              ></path>
            </svg>
            <span className="MuiBadge-badge MuiBadge-dot MuiBadge-invisible MuiBadge-anchorOriginTopRight MuiBadge-anchorOriginTopRightRectangular MuiBadge-overlapRectangular MuiBadge-colorError css-3f9ep2"></span>
          </span>
        </button>
      </div>
    </header>
  );
}
