import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AddUserModal } from "./AddUserModal.tsx";

// Replace the real mutation hook (it would call the API) with a controllable fake.
const mutate = jest.fn();
const reset = jest.fn();
let hookState = { isPending: false, isError: false, error: null as unknown };

jest.mock("../../hooks/useUsers.ts", () => ({
  useRegisterUser: () => ({ mutate, reset, ...hookState }),
}));

function renderModal(props: Partial<Parameters<typeof AddUserModal>[0]> = {}) {
  const onClose = jest.fn();
  const onCreated = jest.fn();
  render(
    // Button can render a router <Link>, so it needs a router around it
    <MemoryRouter>
      <AddUserModal isOpen onClose={onClose} onCreated={onCreated} {...props} />
    </MemoryRouter>,
  );
  return { onClose, onCreated };
}

async function fillForm() {
  await userEvent.type(screen.getByLabelText("First name"), "Casey");
  await userEvent.type(screen.getByLabelText("Last name"), "Morgan");
  await userEvent.type(
    screen.getByLabelText("Email address"),
    "casey@anchored.com",
  );
  await userEvent.type(
    screen.getByLabelText("Temporary password"),
    "Anchor3dTest!",
  );
}

describe("AddUserModal", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    hookState = { isPending: false, isError: false, error: null };
  });

  it("opens the dialog when isOpen is true", () => {
    renderModal();
    expect(screen.getByRole("dialog", { hidden: true })).toHaveAttribute(
      "open",
    );
  });

  it("sends every field, with Patient as the default role", async () => {
    renderModal();
    await fillForm();

    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );

    expect(mutate).toHaveBeenCalledWith(
      {
        firstName: "Casey",
        lastName: "Morgan",
        email: "casey@anchored.com",
        password: "Anchor3dTest!",
        role: "Patient",
      },
      expect.anything(),
    );
  });

  it("sends the role picked in the dropdown", async () => {
    renderModal();
    await fillForm();
    await userEvent.selectOptions(screen.getByLabelText("Role"), "Therapist");

    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );

    expect(mutate.mock.calls[0][0].role).toBe("Therapist");
  });

  it("doesn't submit while required fields are empty", async () => {
    renderModal();

    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );

    expect(mutate).not.toHaveBeenCalled();
  });

  it("reports the new user and closes after a successful save", async () => {
    const created = {
      id: "u9",
      email: "casey@anchored.com",
      firstName: "Casey",
      lastName: "Morgan",
      roles: ["Patient"],
    };
    // Simulate the mutation succeeding: call the onSuccess the component passed in
    mutate.mockImplementation((_request, options) =>
      options.onSuccess(created),
    );
    const { onClose, onCreated } = renderModal();
    await fillForm();

    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );

    expect(onCreated).toHaveBeenCalledWith(created);
    expect(onClose).toHaveBeenCalled();
  });

  it("closes without saving on Cancel", async () => {
    const { onClose } = renderModal();

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalled();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("disables the submit button while saving", () => {
    hookState = { ...hookState, isPending: true };
    renderModal();

    expect(screen.getByRole("button", { name: /creating/i })).toBeDisabled();
  });
});
