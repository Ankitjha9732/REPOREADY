/**
 * Shapes a User document / cached user object for client responses.
 * Never leaks the GitHub access token or refresh token to the frontend.
 */
export function toPublicUser(user) {
  return {
    id: String(user._id ?? user.id),
    githubId: user.githubId,
    username: user.username,
    email: user.email,
    avatar: user.avatar,
  };
}