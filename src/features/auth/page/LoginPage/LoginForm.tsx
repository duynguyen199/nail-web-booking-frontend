import React, { useEffect, useState } from "react";
import "../../page/LoginPage/login.css"
import BackgroundNail from "../../../../assets/background.jpg"
import NailBookBackground from "../../../../assets/naill_background.jpg"
type Props = {};

const LoginForm = (props: Props) => {
  const [isOpened, setIsOpened] = useState(false);

  const openModal = () => {
    setIsOpened(true);
    document.body.style.overflow = "hidden";
  };

  const closeModal = () => {
    setIsOpened(false);
    document.body.style.overflow = "initial";
  };

    useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > window.innerHeight / 3 && !isOpened) {
        setIsOpened(true);
        document.body.style.overflow = "hidden";
      }
    };

    window.addEventListener("scroll", handleScroll);

    const handleKeyDown = (evt: KeyboardEvent) => {
      if (evt.key === "Escape") {
        closeModal();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "initial";
    };
  }, [isOpened]);

  return (
    <div>
      <div className="container"></div>

      {!isOpened && (
        <div className="scroll-down">
          SCROLL DOWN
        <img style={{height:"100%", width:"100%"}} src = {BackgroundNail}/>
        </div>
      )}

      <div className={`modal ${isOpened ? "is-open" : ""}`}>
        <div className="modal-container">
          <div className="modal-left">
            <h1 className="modal-title">Welcome!</h1>
            <p className="modal-desc">

            </p>
            <div className="input-block">
              <label htmlFor="email" className="input-label">
                Email
              </label>
              <input type="email" name="email" id="email" placeholder="Email" />
            </div>
            <div className="input-block">
              <label htmlFor="password" className="input-label">
                Password
              </label>
              <input
                type="password"
                name="password"
                id="password"
                placeholder="Password"
              />
            </div>
            <div className="modal-buttons">
              <a href="#" className="">
                Forgot your password?
              </a>
              <button className="input-button">Login</button>
            </div>
            <p className="sign-up">
              Don't have an account? <a href="#">Sign up now</a>
            </p>
          </div>
          <div className="modal-right">
            <img
              src={NailBookBackground}
              alt=""
            />
          </div>
          <button onClick={closeModal} className="icon-button close-button">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50">
              <path d="M 25 3 C 12.86158 3 3 12.86158 3 25 C 3 37.13842 12.86158 47 25 47 C 37.13842 47 47 37.13842 47 25 C 47 12.86158 37.13842 3 25 3 z M 25 5 C 36.05754 5 45 13.94246 45 25 C 45 36.05754 36.05754 45 25 45 C 13.94246 45 5 36.05754 5 25 C 5 13.94246 13.94246 5 25 5 z M 16.990234 15.990234 A 1.0001 1.0001 0 0 0 16.292969 17.707031 L 23.585938 25 L 16.292969 32.292969 A 1.0001 1.0001 0 1 0 17.707031 33.707031 L 25 26.414062 L 32.292969 33.707031 A 1.0001 1.0001 0 1 0 33.707031 32.292969 L 26.414062 25 L 33.707031 17.707031 A 1.0001 1.0001 0 0 0 32.980469 15.990234 A 1.0001 1.0001 0 0 0 32.292969 16.292969 L 25 23.585938 L 17.707031 16.292969 A 1.0001 1.0001 0 0 0 16.990234 15.990234 z"></path>
            </svg>
          </button>
        </div>
        <button onClick={openModal} className="modal-button">
          Click here to login
        </button>
      </div>
    </div>
  );
};

export default LoginForm;
