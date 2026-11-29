import {
  queryOptions,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { DeviceUpdate, NewDeviceInput } from "@/lib/device-schema";
import { data, isNotFound, keys, useInvalidate } from "@/lib/spaces";

export type {
  Device,
  DeviceInfo,
  DeviceStatus,
  DeviceType,
  NewDeviceInput,
} from "@/lib/device-schema";
export { newDeviceSchema } from "@/lib/device-schema";

const STATUS_POLL_MS = 5000;

export function useDeviceTypes() {
  return useQuery({
    queryKey: ["device-types"],
    queryFn: () => data(api["device-types"].$get()),
    staleTime: Infinity,
  });
}

export function useDevices(spaceId?: string) {
  return useQuery({
    queryKey: [...keys.devices, { spaceId }],
    queryFn: () =>
      data(api.devices.$get({ query: spaceId ? { spaceId } : {} })),
  });
}

const statusQuery = (deviceId: string) =>
  queryOptions({
    queryKey: [...keys.device(deviceId), "status"],
    queryFn: () =>
      data(api.devices[":deviceId"].status.$get({ param: { deviceId } })),
    refetchInterval: STATUS_POLL_MS,
    retry: (count, error) => !isNotFound(error) && count < 3,
  });

export function useDeviceStatus(deviceId: string) {
  return useQuery(statusQuery(deviceId));
}

export function useOnlineCount(deviceIds: Array<string>) {
  return useQueries({
    queries: deviceIds.map(statusQuery),
    combine: (results) => results.filter((r) => r.data?.online).length,
  });
}

export function useCreateDevice() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: NewDeviceInput) =>
      data(api.devices.$post({ json: input })),
    onSuccess: () => invalidate(keys.devices),
  });
}

export function useUpdateDevice(deviceId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (patch: DeviceUpdate) =>
      data(api.devices[":deviceId"].$patch({ param: { deviceId }, json: patch })),
    onSuccess: () => invalidate(keys.devices),
  });
}

export function useDeleteDevice() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (deviceId: string) =>
      data(api.devices[":deviceId"].$delete({ param: { deviceId } })),
    onSuccess: (_, deviceId) => {
      client.removeQueries({ queryKey: keys.device(deviceId) });
      return Promise.all([
        client.invalidateQueries({ queryKey: keys.devices }),
        client.invalidateQueries({ queryKey: keys.spaces }),
      ]);
    },
  });
}

export function useAddDeviceToSpace(spaceId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (deviceId: string) =>
      data(
        api.spaces[":spaceId"].devices[":deviceId"].$put({
          param: { spaceId, deviceId },
        }),
      ),
    onSuccess: () => invalidate(keys.spaces, keys.devices),
  });
}

export function useRemoveDeviceFromSpace(spaceId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (deviceId: string) =>
      data(
        api.spaces[":spaceId"].devices[":deviceId"].$delete({
          param: { spaceId, deviceId },
        }),
      ),
    onSuccess: () => invalidate(keys.spaces, keys.devices),
  });
}
