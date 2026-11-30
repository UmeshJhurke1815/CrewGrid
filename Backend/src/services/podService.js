
import {
  Pod,
  Employee
} from "../models/index.js";

// Create a new Pod
export const createPod = async (podData) => {

  // Step 1: Check duplicate Pod code
  const existingPod = await Pod.findOne({
    podCode: podData.podCode
  });

  if (existingPod) {
    throw new Error("Pod code already exists.");
  }

  // Step 2: Validate Pod Lead
  const podLead = await Employee.findById(podData.podLeadId);

  if (!podLead) {
    throw new Error("Pod Lead employee does not exist.");
  }

  if (podLead.employmentStatus !== "active") {
    throw new Error("Pod Lead employee is inactive.");
  }

  // Step 3: Ensure Pod Lead does not already belong to another Pod
  if (podLead.podId) {
    throw new Error("Pod Lead already belongs to another Pod.");
  }

  // Step 4: Create Pod
  const pod = await Pod.create(podData);

  // Step 5: Assign the Pod to its Pod Lead
  podLead.podId = pod._id;
  await podLead.save();

  return pod;
};


// Get all Pods
export const getAllPods = async () => {
  return await Pod.find()
    .populate("podLeadId", "fullName employeeCode employmentStatus")
    .sort({ createdAt: -1 });
};


// Get Pod by ID
export const getPodById = async (podId) => {

  const pod = await Pod.findById(podId)
    .populate("podLeadId", "fullName employeeCode employmentStatus");

  if (!pod) {
    throw new Error("Pod not found.");
  }

  return pod;
};


// Update Pod
export const updatePod = async (podId, updateData) => {

  const pod = await Pod.findById(podId);

  if (!pod) {
    throw new Error("Pod not found.");
  }

  // Pod code duplicate check
  if (updateData.podCode) {

    const existingPod = await Pod.findOne({
      podCode: updateData.podCode,
      _id: { $ne: podId }
    });

    if (existingPod) {
      throw new Error("Pod code already exists.");
    }
  }

  // Validate new Pod Lead if changed
  if (
    updateData.podLeadId &&
    updateData.podLeadId.toString() !== pod.podLeadId.toString()
  ) {

    const newPodLead = await Employee.findById(updateData.podLeadId);

    if (!newPodLead) {
      throw new Error("New Pod Lead employee does not exist.");
    }

    if (newPodLead.employmentStatus !== "active") {
      throw new Error("New Pod Lead employee is inactive.");
    }

    if (
      newPodLead.podId &&
      newPodLead.podId.toString() !== pod._id.toString()
    ) {
      throw new Error("New Pod Lead already belongs to another Pod.");
    }

    // Release old Pod Lead
    await Employee.findByIdAndUpdate(
      pod.podLeadId,
      { $set: { podId: null } },
      { runValidators: true }
    );

    // Assign new Pod Lead
    newPodLead.podId = pod._id;
    await newPodLead.save();
  }

  Object.assign(pod, updateData);

  await pod.save();

  return pod;
};


// Deactivate Pod
export const deactivatePod = async (podId) => {

  const pod = await Pod.findById(podId);

  if (!pod) {
    throw new Error("Pod not found.");
  }

  pod.isActive = false;

  await pod.save();

  return pod;
};
