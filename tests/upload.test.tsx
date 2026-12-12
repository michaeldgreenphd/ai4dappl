import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Schemas } from "@/api/client";
import { uploadScreen } from "@/app/(app)/admin/upload/screen";
import { UploadFlow } from "@/components/UploadFlow";
import * as demo from "@/lib/demo";

const post = vi.fn();
vi.mock("@/api/client", async (original) => ({
  ...(await original<typeof import("@/api/client")>()),
  api: { POST: (...args: unknown[]) => post(...args) },
}));

const source = () => screen.getByLabelText("Transcript", { exact: true });
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const research = () => screen.getByLabelText(/may be used for research/);
const training = () => screen.getByLabelText(/may also be included/);
const confirm = () => screen.getByLabelText(/The text is synthetic/);
const save = () => button(/^Save \d+ conversation/);
const finding = (address = "first@example.com"): Schemas["ParseOut"] => ({
  findings_count: 1,
  warnings: [],
  conversations: [{
    title: "Synthetic upload",
    title_findings: [],
    source_model_label: null,
    turns: [{
      role: "user",
      text: address,
      findings: [{ start: 0, end: address.length, kind: "email", label: "Email", text: address }],
    }],
  }],
});
const redacted: Schemas["ParseOut"] = {
  findings_count: 0,
  warnings: [],
  conversations: [{
    title: "Synthetic upload",
    title_findings: [],
    source_model_label: null,
    turns: [{ role: "user", text: "[REDACTED EMAIL]", findings: [] }],
  }],
};

async function preview(data = finding()) {
  const user = userEvent.setup();
  post.mockResolvedValueOnce({ data });
  render(<UploadFlow />);
  await user.type(source(), "User: first@example.com");
  await user.click(button("Preview"));
  await screen.findByLabelText(/may be used for research/);
  return user;
}

beforeEach(() => {
  post.mockReset();
});

describe("upload preview", () => {
  it("identifies the synthetic count next to Save after redaction", async () => {
    const mode = vi.spyOn(demo, "DEMO_MODE", "get").mockReturnValue(true);
    try {
      await preview(redacted);
      expect(save()).toHaveAccessibleDescription("Synthetic demo data");
      expect(within(save().parentElement!).getByText("Synthetic demo data")).toBeVisible();
    } finally {
      mode.mockRestore();
    }
  });

  it("describes the limits before input and offers no save without a preview", async () => {
    render(await uploadScreen());
    expect(screen.getByText(/Use only synthetic or de-identified/)).toBeVisible();
    expect(source()).toHaveAccessibleDescription(/misses many names and can flag text/);
    expect(button("Preview")).toBeDisabled();
    expect(screen.queryByRole("button", { name: /^Save / })).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it("retires the previous preview on a source edit or a format change", async () => {
    const user = await preview();
    await user.click(confirm());
    await user.click(research());
    await user.click(training());
    await user.type(source(), " edited");
    expect(screen.queryByRole("article")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Save / })).toBeNull();
    post.mockResolvedValueOnce({ data: finding() });
    await user.click(button("Preview"));
    expect(research()).not.toBeChecked();
    expect(training()).not.toBeChecked();
    expect(confirm()).not.toBeChecked();
    await user.click(screen.getByLabelText("JSON"));
    expect(screen.queryByRole("article")).toBeNull();
    expect(post).toHaveBeenCalledTimes(2);
  });

  it("clears the old preview even if the replacement file cannot be read", async () => {
    const user = await preview();
    const file = new File(["invalid"], "input.json", { type: "application/json" });
    Object.defineProperty(file, "text", { value: () => Promise.reject(new Error("Read error")) });
    await user.upload(screen.getByLabelText(/choose a file/), file);
    expect(await screen.findByRole("alert")).toHaveTextContent(/file could not be read/);
    expect(screen.queryByRole("article")).toBeNull();
    expect(button("Preview")).toBeDisabled();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("requires new decisions for a replacement turn, including after a failed check", async () => {
    const user = await preview();
    await user.click(confirm());
    await user.click(research());
    await user.click(training());
    await user.click(button("Edit the text of turn 1"));
    const text = screen.getByLabelText("Text of turn 1");
    await user.clear(text);
    await user.type(text, "changed@example.com");
    await user.click(button("Finish editing turn 1"));
    expect(save()).toBeDisabled();
    expect(research()).not.toBeChecked();
    expect(training()).not.toBeChecked();
    post.mockRejectedValueOnce(new Error("offline"));
    await user.click(button("Check again"));
    expect(await screen.findByRole("alert")).toHaveFocus();
    expect(save()).toBeDisabled();
    expect(screen.getByText("changed@example.com")).toBeVisible();
    post.mockResolvedValueOnce({ data: finding("changed@example.com") });
    await user.click(button("Check again"));
    expect(confirm()).not.toBeChecked();
    expect(research()).not.toBeChecked();
    expect(training()).not.toBeChecked();
    expect(post).toHaveBeenLastCalledWith("/api/v1/admin/uploads/check", {
      body: {
        conversations: [{ title: "Synthetic upload", source_model_label: null,
          turns: [{ role: "user", text: "changed@example.com" }] }],
        redact: false,
      },
    });
  });

  it("requires a new check after editing the title, speaker or source, or removing a record", async () => {
    const batch = { ...finding(), conversations: [...finding().conversations, ...redacted.conversations] };
    const user = await preview(batch);
    for (const edit of [
      () => user.type(screen.getByLabelText("Title of conversation 1"), " new"),
      () => user.selectOptions(screen.getAllByLabelText("Speaker of turn 1")[0]!, "assistant"),
      () => user.type(screen.getAllByLabelText(/Chatbot named/)[0]!, "Example"),
      () => user.click(button("Leave conversation 2 out")),
    ]) {
      await user.click(confirm());
      await user.click(research());
      await edit();
      expect(save()).toBeDisabled();
      expect(research()).not.toBeChecked();
      post.mockResolvedValueOnce({ data: batch });
      await user.click(button("Check again"));
      expect(confirm()).not.toBeChecked();
    }
  });

  it("keeps the blocked preview and sends only the redacted text after permission", async () => {
    const user = await preview();
    await user.click(research());
    post.mockResolvedValueOnce({
      response: { status: 409 },
      error: { code: "phi_findings", message: "Review identifiers.", ...finding() },
    });
    await user.click(save());
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveFocus();
    expect(within(alert).getByRole("link")).toHaveAttribute("href", "#resolve");
    expect(research()).toBeChecked();
    post.mockResolvedValueOnce({ data: redacted });
    await user.click(button("Redact all 1"));
    expect(post).toHaveBeenCalledTimes(3);
    expect(screen.getByRole("article")).toHaveTextContent("[REDACTED EMAIL]");
    expect(research()).not.toBeChecked();
    await user.click(research());
    await user.click(training());
    post.mockResolvedValueOnce({ data: { conversation_ids: [22], phi_status: "redacted" } });
    await user.click(save());
    expect(post).toHaveBeenLastCalledWith("/api/v1/admin/uploads", {
      body: {
        conversations: [{ title: "Synthetic upload", source_model_label: null,
          turns: [{ role: "user", text: "[REDACTED EMAIL]" }] }],
        upload_format: "text", phi_resolution: "redacted",
        allow_research_use: true, allow_training_use: true,
      },
    });
    await user.click(button("Add more"));
    expect(source()).toHaveValue("");
    await user.type(source(), "User: Second synthetic batch");
    post.mockResolvedValueOnce({ data: finding() });
    await user.click(button("Preview"));
    expect(research()).not.toBeChecked();
    expect(training()).not.toBeChecked();
    expect(training()).toBeDisabled();
    expect(confirm()).not.toBeChecked();
  });

  it("links a permission error to its field and drops training when research is withdrawn", async () => {
    const user = await preview(redacted);
    post.mockResolvedValueOnce({ response: { status: 422 }, error: { detail: "Permission required." } });
    await user.click(save());
    expect(within(screen.getByRole("alert")).getByRole("link")).toHaveAttribute("href", "#research");
    expect(research()).toHaveAccessibleDescription("Permission required.");
    await user.click(research());
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(training());
    await user.click(research());
    expect(training()).not.toBeChecked();
    expect(training()).toBeDisabled();
  });

  it("prevents a pending parse from replacing newer input and retains refused text", async () => {
    const user = userEvent.setup();
    const answer = Promise.withResolvers<unknown>();
    post.mockReturnValueOnce(answer.promise);
    render(<UploadFlow />);
    await user.type(source(), "Invalid input");
    await user.click(button("Preview"));
    expect(source()).toBeDisabled();
    expect(screen.getByLabelText(/choose a file/)).toBeDisabled();
    expect(screen.getByLabelText("JSON")).toBeDisabled();
    answer.resolve({ error: { detail: "Check the speaker labels." } });
    expect(await screen.findByRole("alert")).toHaveFocus();
    expect(source()).toHaveValue("Invalid input");
    expect(source()).toHaveAccessibleDescription(/Check the speaker labels/);
    expect(source()).toBeEnabled();
  });
});
