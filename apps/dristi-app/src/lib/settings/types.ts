/** The document an advocate or clerk sent with their registration: their bar ID. */
export type RegistrationDocument = {
  /** Opens the file through this app (the backend's own link, rewritten to the proxy). */
  url: string;
  /** The file's type, e.g. "image/jpeg" or "application/pdf": decides how it previews. */
  contentType: string;
  filename: string;
};
