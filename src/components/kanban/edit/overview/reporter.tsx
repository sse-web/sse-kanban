import { IKanbanTask } from "@/types";

const ReporterSection = ({
  reporter,
}: {
  reporter: IKanbanTask["reporter"];
}) => (
  <div className="css-70qvj9">
    <span className="css-7wf9v8">Reporter</span>
    <div className="MuiAvatar-root MuiAvatar-circular css-psasbh">
      <img
        alt={reporter.name}
        className="MuiAvatar-img css-45do71"
        src={
          reporter.image ||
          "https://api-prod-minimal-v700.pages.dev/assets/images/avatar/avatar-17.webp"
        }
      />
    </div>
  </div>
);

export default ReporterSection;
