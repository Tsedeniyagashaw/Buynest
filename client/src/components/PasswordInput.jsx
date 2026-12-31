import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { PASSWORD_HINT, PASSWORD_PATTERN } from "../utils/password";

// A password field with a show/hide button. strong: enforce the rules for a new password.
export default function PasswordInput({ strong, className = "form-input", ...props }) {
  const [show, setShow] = useState(false);
  const Icon = show ? EyeOff : Eye;
  return (
    <div className="password-field relative">
      <input
        {...props}
        {...(strong && { pattern: PASSWORD_PATTERN, title: PASSWORD_HINT, autoComplete: "new-password" })}
        type={show ? "text" : "password"}
        className={`${className} pr-11`}
      />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-0 px-3 text-gray-500 hover:text-gray-900">
        <Icon className="h-4 w-4" />
      </button>
    </div>
  );
}
