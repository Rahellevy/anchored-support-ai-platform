import { mockUsers } from "../mocks/users";
import { simulateNetwork } from "../mocks/simulateNetwork";
import type { ManagedUser } from "../types/managedUser";
import { httpClient } from "./client";
import { USE_MOCKS } from "./mockMode";
import type { RegisterRequest, User } from "../types/auth.ts";

/** Admin endpoints: /api/admins/users and /api/admins/patients (Endpoints/Admin/AdminEndpoints.cs). */
const ENDPOINTS = {
  USERS: "/admins/users",
  ADD_USER: "/admins/users/register",
  ASSIGN_THERAPIST: (patientId: string) =>
    `/admins/patients/${patientId}/therapist`,
};

/** All accounts, for the admin Users page. */
export async function getManagedUsers(): Promise<ManagedUser[]> {
  if (USE_MOCKS) {
    await simulateNetwork();
    return structuredClone(mockUsers);
  }
  const { data } = await httpClient.get<ManagedUser[]>(ENDPOINTS.USERS);
  return data;
}

/** Assign a patient to a therapist, or unassign with null. */
export async function assignTherapist(
  patientId: string,
  therapistId: string | null,
): Promise<void> {
  if (USE_MOCKS) {
    await simulateNetwork();
    const patient = mockUsers.find(
      (u) => u.id === patientId && u.role === "Patient",
    );
    if (patient) patient.therapistId = therapistId;
    return;
  }
  await httpClient.put(ENDPOINTS.ASSIGN_THERAPIST(patientId), { therapistId });
}

export async function registerUser(newUser: RegisterRequest): Promise<User> {
  if (USE_MOCKS) {
    await simulateNetwork();
    const id = `u${Date.now()}`;
    // Add a row so the Users table (and its counts) refresh like they would with the backend
    mockUsers.push({
      id,
      name: `${newUser.firstName} ${newUser.lastName}`,
      role: newUser.role,
      therapistId: null,
      disclosure: newUser.role === "Patient" ? "Pending" : "Not Required",
      status: "Active",
    });
    return {
      id,
      email: newUser.email,
      firstName: newUser.firstName,
      lastName: newUser.lastName,
      roles: [newUser.role],
    };
  }

  const { data } = await httpClient.post<User>(ENDPOINTS.ADD_USER, newUser);
  return data;
}
