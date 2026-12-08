import { useState } from "react";
import { useSelector } from "@/store";
import Comment from "./comment";
import Lightbox from "@/components/others/lightbox";

export default function KanbanEditComments() {
  const { currentTask } = useSelector((state) => state.kanban);
  if (!currentTask) return;
  if (!currentTask.comments) return;

  const [selectedImage, setSelectedImage] = useState<number>(-1);

  const imagesLightBox = currentTask.comments
    .filter((comment) => comment.messageType === "image")
    .map((item) => ({ src: item.message }));

  const handleOpenLightbox = (imageUrl: string) => {
    const imageIndex = imagesLightBox.findIndex(
      (image) => image.src === imageUrl
    );
    setSelectedImage(imageIndex);
  };

  const handleCloseLightbox = () => {
    setSelectedImage(-1);
  };

  return (
    <>
      <ul className="MuiBox-root css-v0qyiu">
        {currentTask.comments &&
          currentTask.comments.length > 0 &&
          currentTask.comments.map((comment, index) => (
            <Comment
              comment={comment}
              key={index}
              handleOpenLightbox={handleOpenLightbox}
            />
          ))}
      </ul>

      <Lightbox
        index={selectedImage}
        slides={imagesLightBox}
        open={selectedImage >= 0}
        close={handleCloseLightbox}
      />
    </>
  );
}
