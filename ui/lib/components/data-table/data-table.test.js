// @vitest-environment jsdom
import { expect, it } from "vitest";
import { createDataTable } from "./data-table.js";

it("keeps header cells and widths stable while loading and replacing body data", () => {
  const table = createDataTable({ columns: [{ id: "id", header: "ID", width: "15%" }, { id: "name", header: "Tên", width: "85%" }], data: [{ id: "1", name: "Ngắn" }] });
  const headers = [...table.element.querySelectorAll("th")];
  expect(headers.map((cell) => cell.style.width)).toEqual(["15%", "85%"]);
  const body = table.element.tBodies[0];
  const widths = headers.map((cell) => cell.style.width);
  table.setLoading(true);
  expect(body.getAttribute("aria-busy")).toBe("true");
  expect([...table.element.querySelectorAll("th")]).toEqual(headers);
  table.setData([{ id: "2", name: "Nội dung dài ".repeat(40) }]);
  table.setLoading(false);
  expect(table.element.tBodies[0]).toBe(body);
  headers.forEach((cell, i) => expect(table.element.querySelectorAll("th")[i]).toBe(cell));
  expect([...table.element.querySelectorAll("th")].map((cell) => cell.style.width)).toEqual(widths);
  expect(table.element.classList.contains("table-fixed")).toBe(true);
  expect(table.element.tHead.classList.contains("sticky")).toBe(true);
  expect(body.rows[0].cells[1].classList.contains("whitespace-normal")).toBe(true);
  table.destroy();
});
