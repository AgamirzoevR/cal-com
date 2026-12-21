import "@typespec/http";
import "@typespec/openapi3";

using Http;

@service(#{ title: "Запись на звонок" })
@server("http://127.0.0.1:3100", "Local development")
namespace BookingService;
