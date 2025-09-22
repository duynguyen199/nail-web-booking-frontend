import React from "react";
import "../RegisterPage/Register.css"
type Props = {};

const RegisterForm = (props: Props) => {
  return (
    <div>
      {" "}
      <div className="register-container">
        <form action="" className="register">
          <h1>Registration</h1>
          <fieldset className="row1">
            <legend>Account Details</legend>
            <p>
              <label>Email *</label>
              <input type="text" />
              <label>Repeat email *</label>
              <input type="text" />
            </p>
            <p>
              <label>Password *</label>
              <input type="password" />
              <label>Repeat Password *</label>
              <input type="password" />
              <label className="obinfo">* obligatory fields</label>
            </p>
          </fieldset>
          <fieldset className="row2">
            <legend>Personal Details</legend>
            <p>
              <label>Name *</label>
              <input type="text" className="long" />
            </p>
            <p>
              <label>Phone *</label>
              <input type="text" maxLength={10} />
            </p>
            <p>
              <label className="optional">Street</label>
              <input type="text" className="long" />
            </p>
            <p>
              <label>City *</label>
              <input type="text" className="long" />
            </p>
            <p>
              <label>Country *</label>
              <select>
                <option value=""></option>
                <option value="1">United States</option>
              </select>
            </p>
            <p>
              <label className="optional">Website</label>
              <input type="text" className="long" defaultValue="http://" />
            </p>
          </fieldset>
          <fieldset className="row3">
            <legend>Further Information</legend>
            <p>
              <label>Gender *</label>
              <input type="radio" value="male" />
              <label className="gender">Male</label>
              <input type="radio" value="female" />
              <label className="gender">Female</label>
            </p>
            <p>
              <label>Birthdate *</label>
              <select className="date">
                {Array.from({ length: 31 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {String(i + 1).padStart(2, "0")}
                  </option>
                ))}
              </select>
              <select>
                {[
                  "January",
                  "February",
                  "March",
                  "April",
                  "May",
                  "June",
                  "July",
                  "August",
                  "September",
                  "October",
                  "November",
                  "December",
                ].map((month, index) => (
                  <option key={index + 1} value={index + 1}>
                    {month}
                  </option>
                ))}
              </select>
              <input
                className="year"
                type="text"
                size={4}
                maxLength={4}
                placeholder="e.g. 1976"
              />
            </p>
            <div className="infobox">
              <h4>Helpful Information</h4>
              <p>
                Here comes some explaining text, sed ut perspiciatis unde omnis
                iste natus error sit voluptatem accusantium doloremque
                laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore
                veritatis et quasi architecto beatae vitae dicta sunt explicabo.
              </p>
            </div>
          </fieldset>
          <fieldset className="row4">
            <legend>Terms and Mailing</legend>
            <p className="agreement">
              <input type="checkbox" />
              <label>
                * I accept the <a href="#">Terms and Conditions</a>
              </label>
            </p>
            <p className="agreement">
              <input type="checkbox" />
              <label>I want to receive personalized offers by your site</label>
            </p>
            <p className="agreement">
              <input type="checkbox" />
              <label>
                Allow partners to send me personalized offers and related
                services
              </label>
            </p>
          </fieldset>
          <div>
            <button type="submit" className="button">
              Register &raquo;
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default RegisterForm;
