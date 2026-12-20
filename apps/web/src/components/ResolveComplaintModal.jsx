import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from "@mui/material";
import React, { useState } from "react";
import { toast } from "react-toastify";
import { submitResolution } from "../utils/complaintApi";
import { uploadToCloudinary } from "../utils/cloudinaryUploader";

const ResolveComplaintModal = ({ complaint, open, onClose }) => {
    const [resolutionImage, setResolutionImage] = useState(null);
    const [imagePreview, setImagePreview] = useState("");
    const [note, setNote] = useState("");
    const [isUploading, setIsUploading] = useState(false);

    React.useEffect(() => () => {
        if (imagePreview) URL.revokeObjectURL(imagePreview);
    }, [imagePreview]);

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setResolutionImage(file);
            setImagePreview(URL.createObjectURL(file));
        }
    };

    const handleSubmit = async () => {
        setIsUploading(true);
        try {
            const imageUrl = resolutionImage ? await uploadToCloudinary(resolutionImage) : undefined;
            await submitResolution(complaint.id, imageUrl, note.trim());
            toast.success("Complaint resolved successfully!");
            handleClose();
        } catch (error) {
            toast.error("Failed to resolve complaint. Please try again.");
            console.error("Error resolving complaint:", error);
        } finally {
            setIsUploading(false);
        }
    };

    const handleClose = () => {
        setNote("");
        setResolutionImage(null);
        setImagePreview("");
        onClose();
    };

    return (
        <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm" PaperProps={{ className: "!rounded-2xl" }}>
            <DialogTitle className="!border-b !border-slate-200">
                <p className="text-xs uppercase tracking-wider text-slate-500 font-bold">Resolution Upload</p>
                <h3 className="text-lg font-extrabold mt-1">Resolve: {complaint.reason}</h3>
            </DialogTitle>
            <DialogContent className="!pt-4">
                <TextField fullWidth required multiline label="Resolution note" value={note} onChange={event => setNote(event.target.value)} inputProps={{maxLength: 1000}}/>
                <p className="my-2 text-slate-600">
                    You can attach a photo of the completed work (optional).
                </p>
                <Button variant="contained" component="label" fullWidth className="!rounded-full !mt-2">
                    Upload After Photo
                    <input type="file" hidden accept="image/*" onChange={handleFileChange} />
                </Button>
                {imagePreview && (
                    <div className="mt-4 frost-panel p-3">
                        <p className="font-semibold text-center">Preview</p>
                        <img src={imagePreview} alt="Resolution preview" className="w-full h-auto rounded-xl object-contain max-h-64 mt-2 bg-slate-100" />
                    </div>
                )}
            </DialogContent>
            <DialogActions className="!px-6 !pb-5 !border-t !border-slate-200">
                <Button onClick={handleClose} color="secondary" variant="outlined">Cancel</Button>
                <Button onClick={handleSubmit} color="primary" variant="contained" disabled={isUploading || !note.trim()}>
                    {isUploading ? "Submitting..." : "Submit Resolution"}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default ResolveComplaintModal;

