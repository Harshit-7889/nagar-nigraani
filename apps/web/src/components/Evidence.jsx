import React, { useState } from "react";
import { apiClient } from "../utils/apiClient";
import { toast } from "react-toastify";

export default function Evidence({ id }) {
  const [photo, setPhoto] = useState("");
  return photo ? (
    <img alt="Submitted evidence" src={"data:image/jpeg;base64," + photo} />
  ) : (
    <button
      type="button"
      className="secondary"
      onClick={async () => {
        try {
          setPhoto((await apiClient.get("/complaints/" + id + "/evidence")).data.photo);
        } catch {
          toast.error("Could not load photo");
        }
      }}
    >
      View submitted photo
    </button>
  );
}
