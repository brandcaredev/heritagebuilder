export const isAdmin = ({
  user,
}: {
  user?: { collection?: string; role?: unknown } | null;
}) => user?.collection === "users" && user.role === "admin";
