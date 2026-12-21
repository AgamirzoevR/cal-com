import "@typespec/http";
import "@typespec/openapi3";

using Http;

@service(#{ title: "Запись на звонок" })
@server("http://127.0.0.1:3100", "Local development")
namespace BookingService;

model MeetingType {
  id: string;
  title: string;
  description: string;
  durationMinutes: int32;
}

model CreateMeetingTypeRequest {
  id: string;
  title: string;
  description?: string;
  durationMinutes: int32;
}

model FieldError {
  field: string;
  message: string;
}

model ErrorResponse {
  code: string;
  message: string;
  fieldErrors?: FieldError[];
}

@route("/api/meeting-types")
@get
op listMeetingTypes(): {
  @statusCode statusCode: 200;
  @body body: MeetingType[];
};

@route("/api/meeting-types")
@post
op createMeetingType(
  @body body: CreateMeetingTypeRequest,
): {
    @statusCode statusCode: 201;
    @body body: MeetingType;
  } | {
    @statusCode statusCode: 400;
    @body body: ErrorResponse;
  } | {
    @statusCode statusCode: 409;
    @body body: ErrorResponse;
  };
