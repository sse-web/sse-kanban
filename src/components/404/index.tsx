"use client";

import { useRotate } from "@/hooks/useRotate";
import React from "react";

export default function () {
  const transform = useRotate();
  return (
    <div className="root">
      <div className="css-0">
        <header
          className="css-11avmkz"
          // className="css-1lx93y4"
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
                    <stop
                      offset="1"
                      stopColor="var(--palette-primary-main)"
                    ></stop>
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
                    <stop
                      offset="1"
                      stopColor="var(--palette-primary-main)"
                    ></stop>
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
                    <stop
                      offset="1"
                      stopColor="var(--palette-primary-main)"
                    ></stop>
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

        <main className="css-3nvmy0">
          <div className="css-7lewpn">
            <div className="css-1lhp5ua">
              <div style={{ transform: "none", opacity: 1 }}>
                <h3 className="css-11m6g5w">Sorry, page not found!</h3>
              </div>
              <div style={{ transform: "none", opacity: 1 }}>
                <p className="css-uki4dm">
                  Sorry, we couldn’t find the page you’re looking for. Perhaps
                  you’ve mistyped the URL? Be sure to check your spelling.
                </p>
              </div>
              <div style={{ transform: "none", opacity: 1 }}>
                <svg
                  className="MuiSvgIcon-root MuiSvgIcon-fontSizeMedium css-13y2yvu"
                  focusable="false"
                  aria-hidden="true"
                  viewBox="0 0 480 360"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <defs>
                    <linearGradient
                      id="_r_ao_"
                      x1="19.496%"
                      x2="77.479%"
                      y1="71.822%"
                      y2="16.69%"
                    >
                      <stop
                        offset="0%"
                        stopColor="var(--palette-primary-main)"
                      ></stop>
                      <stop
                        offset="100%"
                        stopColor="var(--palette-primary-main)"
                        stopOpacity="0"
                      ></stop>
                    </linearGradient>
                  </defs>
                  <path
                    fill="url(#_r_ao_)"
                    fillRule="nonzero"
                    d="M0 198.78c0 41.458 14.945 79.236 39.539 107.786 28.214 32.765 69.128 53.365 114.734 53.434a148.44 148.44 0 0056.495-11.036c9.051-3.699 19.182-3.274 27.948 1.107a75.779 75.779 0 0033.957 8.01c5.023 0 9.942-.494 14.7-1.433 13.58-2.67 25.94-8.99 36.09-17.94 6.378-5.627 14.547-8.456 22.897-8.446h.142c27.589 0 53.215-8.732 74.492-23.696 19.021-13.36 34.554-31.696 44.904-53.224C474.92 234.58 480 213.388 480 190.958c0-76.93-59.774-139.305-133.498-139.305-7.516 0-14.88.663-22.063 1.899C305.418 21.42 271.355 0 232.499 0a103.651 103.651 0 00-45.88 10.661c-13.24 6.487-25.011 15.705-34.64 26.939-32.698.544-62.931 11.69-87.676 30.291C25.351 97.155 0 144.882 0 198.781z"
                    opacity="0.2"
                  ></path>
                  <image
                    href="https://pub-c5e31b5cdafb419fb247a8ac2e78df7a.r2.dev/public/assets/illustrations/characters/character-question.webp"
                    height="280"
                    x="220"
                    y="40"
                  ></image>
                  <path
                    fill="#FFAB00"
                    d="M111.1 141.2c58.7-1 58.6-88.3 0-89.2-58.6 1-58.6 88.3 0 89.2z"
                    opacity="0.12"
                  ></path>
                  <path
                    fill="#FFD666"
                    d="M111.1 120c30.8-.5 30.8-46.3 0-46.8-30.8.5-30.8 46.3 0 46.8z"
                  ></path>
                  <path
                    fill="var(--primary-darker)"
                    d="M244.9 182.5c82.3 1.4 82.2 123.8 0 125.2-82.3-1.5-82.3-123.8 0-125.2zm0 23.1c-51.8.9-51.8 77.9 0 78.8 51.8-.9 51.7-77.9 0-78.8z"
                  ></path>
                  <path
                    fill="url(#paint0_linear_1_119)"
                    d="M175 265.6c1-8.7-12.1-4.8-17-5.6v-66.6c0-4.5-1.5-5.6-5.6-5.6-5.3.3-13.8-1.4-17.1 4l-55 68.3c-2.7 3.3-1.8 8.8-2 12.8 0 4.1 1.5 5.6 5.6 5.6h54.7v21.7c-.9 7.9 9.1 5.2 13.7 5.6 4.1 0 5.6-1.5 5.6-5.6v-21.7c13.8-1.1 18.1 4.5 17.1-12.9zm-72.5-5.6l36-44.4V260h-36zm309.1 5.6c1-8.7-12.2-4.8-17.1-5.6v-66.6c0-4.5-1.5-5.6-5.6-5.6-5.3.3-13.7-1.4-17.1 4l-55 68.3c-2.7 3.3-1.9 8.8-2 12.8 0 4.1 1.5 5.6 5.6 5.6h54.7v21.7c-.9 7.9 9.1 5.2 13.7 5.6 4.1 0 5.6-1.5 5.6-5.6v-21.7c14.1-1.1 18.2 4.5 17.2-12.9zm-72.4-5.6l36-44.4V260h-36z"
                  ></path>
                  <path
                    fill="var(--primary-main)"
                    d="M425.6 118.2c0-5-4.6-9-9.6-8.2-2-3.7-6-6-10.2-5.9 4.3-21.4-30-21.4-25.7 0-8.7-.8-15.1 9.4-10.4 16.8 2.1 3.5 5.9 5.6 10 5.5h38.7v-.1c4.1-.4 7.2-3.9 7.2-8.1zM104.3 200c.1-4.2-4.1-7.8-8.2-7-1.7-3.2-5.1-5.1-8.8-5 3.8-18.4-25.8-18.4-22 0-7.4-.7-12.9 8.1-8.9 14.4 1.8 3 5.1 4.8 8.6 4.7h33.2v-.1c3.4-.4 6.1-3.4 6.1-7z"
                    opacity="0.08"
                  ></path>
                  <defs>
                    <linearGradient
                      id="paint0_linear_1_119"
                      x1="78.3"
                      x2="78.3"
                      y1="187.77"
                      y2="305.935"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop stopColor="var(--primary-light)"></stop>
                      <stop offset="1" stopColor="var(--primary-dark)"></stop>
                    </linearGradient>
                  </defs>
                </svg>
              </div>
              <a
                className="MuiButtonBase-root MuiButton-root MuiButton-contained MuiButton-containedInherit MuiButton-sizeLarge MuiButton-containedSizeLarge MuiButton-colorInherit MuiButton-disableElevation MuiButton-root MuiButton-contained MuiButton-containedInherit MuiButton-sizeLarge MuiButton-containedSizeLarge MuiButton-colorInherit MuiButton-disableElevation css-19gbo7k"
                tabIndex={0}
                href="/"
                data-discover="true"
              >
                Go to home
              </a>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
