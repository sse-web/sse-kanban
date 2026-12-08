import type { IKanbanTask } from "@/types";

const ReporterSection = ({
  reporter,
}: {
  reporter: IKanbanTask["reporter"];
}) => (
  <div className="css-70qvj9">
    <span className="css-7wf9v8">Reporter</span>
    <div
      title={reporter.name}
      className="MuiAvatar-root MuiAvatar-circular css-psasbh"
      style={
        !reporter.image
          ? {
              backgroundColor: "#1c252e",
              color: "#ffffff",
              fontSize: "0.75rem",
              fontWeight: 700,
            }
          : undefined
      }
    >
      {reporter.image ? (
        <img
          alt={reporter.name}
          className="MuiAvatar-img css-45do71"
          src={reporter.image}
        />
      ) : (
        reporter.name.slice(0, 2).toUpperCase()
      )}
    </div>
  </div>
);

export default ReporterSection;
