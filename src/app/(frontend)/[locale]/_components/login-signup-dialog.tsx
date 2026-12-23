import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useState } from "react";
import Login from "./login";
import Register from "./register";
import ForgotPassword from "./login/forgot-password";

const LoginSignupDialog = ({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
}) => {
  const [activeDialog, setActiveDialog] = useState<
    "login" | "register" | "forgot-password"
  >("login");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="bg-brown-200 mx-auto flex w-full flex-col justify-center space-y-6 border-none sm:w-[450px]">
        {activeDialog === "login" ? (
          <Login
            switchDialog={() => setActiveDialog("register")}
            closeDialog={() => setOpen(false)}
            goToForgotPassword={() => setActiveDialog("forgot-password")}
          />
        ) : activeDialog === "register" ? (
          <Register
            switchDialog={() => setActiveDialog("login")}
            closeDialog={() => setOpen(false)}
          />
        ) : (
          <ForgotPassword
            backToLogin={() => setActiveDialog("login")}
            closeDialog={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};

export default LoginSignupDialog;
