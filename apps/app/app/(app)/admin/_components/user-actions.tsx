import { hasAdminRole } from "@repo/auth/admin";
import { DeleteAccountAction, ExportDataAction } from "./account-actions";
import { AdminAction } from "./admin-action";

// The user page's account-level support actions, in three places: the
// everyday one in the head (Export data), what changes their access
// (sessions, the verified email, the admin role) and what takes the account
// away (ban, delete) in the side column. Every one confirms, asks for a
// reason and lands in the audit log, as it always did.

interface UserActionProps {
  userId: string;
  email: string;
  banned: boolean;
  emailVerified: boolean;
  role: string | null;
  isSelf: boolean;
}

/** In the page's head: the everyday action. */
export function UserHeadActions({
  userId,
  email,
}: Pick<UserActionProps, "userId" | "email">) {
  return <ExportDataAction email={email} userId={userId} />;
}

/** Their sessions, their verified email and the admin role. */
export function UserAccessActions({
  userId,
  email,
  emailVerified,
  role,
  isSelf,
}: Omit<UserActionProps, "banned">) {
  const isAdminRole = hasAdminRole(role);
  return (
    <>
      <AdminAction
        action="revokeSessions"
        confirmLabel="Sign out everywhere"
        description="Ends every session on every device. They can sign in again right away (e.g. after a lost laptop)."
        input={{ userId }}
        label="Revoke sessions"
        success="Sessions revoked"
        title="Revoke all sessions"
        variant="outline"
      />
      {!emailVerified && (
        <AdminAction
          action="markEmailVerified"
          confirmLabel="Mark verified"
          description={`Only when ${email} is confirmed to belong to this person.`}
          input={{ userId }}
          label="Mark email verified"
          success="Email marked verified"
          title="Mark email verified"
          variant="outline"
        />
      )}
      <AdminAction
        action="setRole"
        confirmLabel={isAdminRole ? "Remove admin" : "Make admin"}
        description={
          isAdminRole
            ? "They lose access to this panel."
            : "They get full access to this panel, including these actions."
        }
        destructive={!isAdminRole}
        disabled={isSelf && isAdminRole}
        disabledHint="You can't remove your own admin role"
        input={{ userId, role: isAdminRole ? "user" : "admin" }}
        label={isAdminRole ? "Remove admin" : "Make admin"}
        success={isAdminRole ? "Admin role removed" : "Admin role granted"}
        title={isAdminRole ? "Remove admin role" : "Grant admin role"}
        variant="ghost"
      />
    </>
  );
}

/** Ban or unban, and delete the account. */
export function UserRemovalActions({
  userId,
  email,
  banned,
  isSelf,
}: Pick<UserActionProps, "userId" | "email" | "banned" | "isSelf">) {
  return (
    <>
      {banned ? (
        <AdminAction
          action="unban"
          confirmLabel="Unban"
          description={`${email} can sign in again.`}
          input={{ userId }}
          label="Unban"
          success={`Unbanned ${email}`}
          title="Unban user"
        />
      ) : (
        <AdminAction
          action="ban"
          confirmLabel="Ban"
          description="Signs them out everywhere and blocks new sign-ins. They see the reason when they try to sign in."
          destructive
          disabled={isSelf}
          disabledHint="You can't ban yourself"
          input={{ userId }}
          label="Ban"
          numberField={{
            name: "expiresInDays",
            label: "Lift automatically after (days, optional)",
            min: 1,
            max: 3650,
          }}
          success={`Banned ${email}`}
          title={`Ban ${email}`}
        />
      )}
      <DeleteAccountAction email={email} isSelf={isSelf} userId={userId} />
    </>
  );
}
