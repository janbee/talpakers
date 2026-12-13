import * as React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { tap } from 'rxjs';
import { ButtonProps } from 'semantic-ui-react/dist/commonjs/elements/Button/Button';
import { orderBy, sum, sumBy } from 'lodash';
import { UserColumnSortModel, UserStatusModel } from '../../../api/rxjs-client/models/custom.models';
import { GetUserStatusUtil } from '../../../common/utils';
import {
  getLastSundayToSaturdayDates,
  getMTDates,
  getSundayToSaturdayDates,
  getWithExpiry,
  setWithExpiry,
  UserSupabaseModel,
  WithdrawalModel,
} from '@PlayAb/shared';
import { SharedApiSupabase } from '@PlayAb/services';
import { CheckboxProps } from 'semantic-ui-react/dist/commonjs/modules/Checkbox/Checkbox';
import { useLocation, useNavigate } from 'react-router-dom';

const PaidCheck = 'paid-check';

const useUserList = () => {
  const [rawList, setRawList] = useState<UserSupabaseModel[]>([]);
  const [list, setList] = useState<UserSupabaseModel[]>([]);
  const [gDriveList, setGDriveList] = useState<{ [key: string]: string }>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const [selectedUsers, setSelectedUsers] = useState<Map<string, boolean>>(new Map());
  const [paidCheck, setPaidCheck] = React.useState<Record<string, boolean>>(() => {
    const [value] = getWithExpiry(PaidCheck);
    return value ?? {};
  });
  useEffect(() => {
    const usersFromUrl = location.pathname.replace('/users/', '').split(',').filter(Boolean);
    const newMap = new Map<string, boolean>();
    usersFromUrl.forEach((item) => newMap.set(item, true));

    setSelectedUsers(newMap);
  }, [location.pathname]);

  // Sun-Sat week: weekStart/weekEnd and lastWeekStart come from the Sun-Sat helpers,
  // the rest (fromNow, isWithinTomorrow, ...) still comes from getMTDates().
  const dates = useMemo(() => {
    const lastWeek = getLastSundayToSaturdayDates();
    return {
      ...getMTDates(),
      ...getSundayToSaturdayDates(),
      lastWeekStart: lastWeek.weekStart,
      lastWeekEnd: lastWeek.weekEnd,
    };
  }, []);

  const handlePaidCheck = React.useCallback((transactionId: string, checked: boolean) => {
    setPaidCheck((prev) => {
      const next = { ...prev, [transactionId]: checked };
      if (!checked) delete next[transactionId];
      const { weekEnd } = getSundayToSaturdayDates();
      const msUntilWeekEnd = weekEnd.getTime() - Date.now();
      setWithExpiry(PaidCheck, next, msUntilWeekEnd);
      return next;
    });
  }, []);


  const getSort = useCallback(
    (list: UserSupabaseModel[], data: ButtonProps) => {
      const { weekStart } = dates;

      if (data.filter === UserStatusModel.IsDone) {
        return orderBy(
          list,
          [
            (user) => {
              const userStatus = GetUserStatusUtil(user);
              return userStatus === UserStatusModel.IsDone;
            },
            (user) => user.updatedAt ?? user.createdAt,
          ],
          ['desc', 'desc']
        );
      } else if (data.filter === UserStatusModel.InProgress) {
        return orderBy(
          list,
          [
            (user) => {
              const userStatus = GetUserStatusUtil(user);
              return userStatus === UserStatusModel.InProgress;
            },
            (user) => {
              const weeklySummary = user?.data.weeklySummary?.find(
                (item) => item.data.weekStart === weekStart.toISOString()
              );
              return weeklySummary?.data.totalStaked ?? 0;
            },
          ],
          ['desc', 'desc']
        );
      } else if (data.filter === UserStatusModel.IsWaiting) {
        return orderBy(
          list,
          [
            (user) => {
              const userStatus = GetUserStatusUtil(user);
              return userStatus === UserStatusModel.IsWaiting;
            },
            (user) => user.updatedAt ?? user.createdAt,
          ],
          ['desc', 'desc']
        );
      } else if (data.filter === UserColumnSortModel.NextWithdrawal) {
        return orderBy(
          list,
          [
            (user) => {
              const maintainCash = user.data.userSession?.autoCashout?.maintainCash ?? 100;
              const fixedAmount = (user.data.userSession?.autoCashout?.fixedAmount ?? 900) + maintainCash;
              const cashout = user.data.userSession?.cashout ?? 0;
              return Math.floor((cashout / fixedAmount) * 100);
            },
          ],
          ['desc']
        );
      } else if (data.filter === UserColumnSortModel.Earnings) {
        return orderBy(
          list,
          [
            (user) => {
              const weeklySummary = user?.data.weeklySummary?.find(
                (item) => item.data.weekStart === weekStart.toISOString()
              );
              return weeklySummary?.data.totalEarnings ?? 0;
            },
          ],
          ['asc']
        );
      } else if (data.filter === UserColumnSortModel.OpenBets) {
        return orderBy(
          list,
          [
            (user) => {
              const weeklySummary = user?.data.weeklySummary?.find(
                (item) => item.data.weekStart === weekStart.toISOString()
              );
              return weeklySummary?.data.openBets ?? 0;
            },
          ],
          ['desc']
        );
      } else if (data.filter === UserColumnSortModel.Active) {
        return orderBy(
          list,
          [
            (user) => {
              return user.updatedAt;
            },
          ],
          ['desc']
        );
      }

      return list;
    },
    [dates]
  );

  const fetchUsersWithWeeklySummary = useCallback(
    (sortFilter: ButtonProps) => {
      setLoading(true);
      setError(false);

      return SharedApiSupabase.getUsersWithWeeklySummary()
        .pipe(tap(() => setLoading(false)))
        .subscribe({
          next: (res) => {
            const userList = res.data ?? [];
            setRawList(userList);
            const sorted = getSort(userList, sortFilter);
            setList(sorted);
          },
          error: () => {
            setError(true);
            setLoading(false);
          },
        });
    },
    [getSort]
  );

  useEffect(() => {
    const gDrive$ = SharedApiSupabase.getGDriveList().subscribe((res) => {
      const apkMap = res.reduce((acc: any, file: any) => {
        const match = file.name.match(/^app-([A-Z]+)-release/);
        if (match) {
          const key = match[1]; // e.g. "LISA", "ROMMI"
          acc[key] = file.id;
        }
        return acc;
      }, {} as any);

      setGDriveList(apkMap);
    });
    const user$ = fetchUsersWithWeeklySummary({ filter: UserColumnSortModel.Earnings });

    return () => {
      gDrive$.unsubscribe();
      user$.unsubscribe();
    };
  }, [fetchUsersWithWeeklySummary]);

  const handleOrderByStatus = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>, data: ButtonProps) => {
      event.preventDefault();
      fetchUsersWithWeeklySummary(data);
    },
    [fetchUsersWithWeeklySummary]
  );

  const computedStats = useMemo(() => {
    const { weekStart, lastWeekStart } = dates;
    let doneCount = 0;
    let inProgressCount = 0;
    let waitingCount = 0;
    let restricted = 0;
    let hasAnyFreeBet = false;
    const allBonus: number[] = [];
    const allWithdrawals: Array<WithdrawalModel> = [];
    const allLastWeekWinnings: number[] = [];
    const allWeeklyAproxWinnings: number[] = [];

    list.forEach((item) => {
      const userStatus = GetUserStatusUtil(item);
      if (userStatus === UserStatusModel.IsDone) doneCount++;
      if (userStatus === UserStatusModel.InProgress) inProgressCount++;
      if (userStatus === UserStatusModel.IsWaiting) waitingCount++;

      const weeklySummary = item.data.weeklySummary?.find(
        (betSum) => betSum.data.weekStart === weekStart.toISOString()
      );
      const lastWeekSummary = item.data.weeklySummary?.find(
        (betSum) => betSum.data.weekStart === lastWeekStart.toISOString()
      );

      if (weeklySummary) {
        if (weeklySummary.data.metadata?.hasBetRestriction) restricted++;
        if ((weeklySummary.data.freeBets?.length ?? 0) > 0) hasAnyFreeBet = true;

        const bonus = sumBy(weeklySummary.data.bonuses, 'Amount');
        allBonus.push(bonus);
        allWeeklyAproxWinnings.push(weeklySummary.data.winnings);

        if (lastWeekSummary) {
          allLastWeekWinnings.push(bonus + lastWeekSummary.data.totalEarnings);
        }

        if (weeklySummary.data.withdrawals?.length) {
          weeklySummary.data.withdrawals.forEach((withdrawal) => {
            withdrawal.build = item.data.build;
            allWithdrawals.push(withdrawal);
          });
        }
      }
    });

    // Sort allWithdrawals by TransactionDateTime
    const sortedWithdrawals = orderBy(allWithdrawals, 'TransactionDateTime', 'desc');

    return {
      statusCount: {
        [UserStatusModel.IsDone]: doneCount,
        [UserStatusModel.InProgress]: inProgressCount,
        [UserStatusModel.IsWaiting]: waitingCount,
      },
      restrictedCount: restricted,
      hasFreeBet: hasAnyFreeBet,
      totals: {
        bonus: sum(allBonus),
        lastWeekWinnings: sum(allLastWeekWinnings),
        weekWinnings: sum(allWeeklyAproxWinnings),
        withdrawals: sortedWithdrawals,
      },
    };
  }, [list, dates]);

  const { statusCount, restrictedCount, hasFreeBet, totals } = computedStats;

  const handleRowClick = useCallback(
    (user: UserSupabaseModel) => () => {
      setSelectedUsers(new Map([[user._id, true]]));

      navigate(`./${user._id}`, {
        relative: 'route',
        replace: location.pathname.includes('@'),
      });
    },
    [location.pathname, navigate]
  );

  const handleCheckboxMultiUserChange = useCallback(
    (event: React.FormEvent<HTMLInputElement>, data: CheckboxProps) => {
      event.stopPropagation();

      setSelectedUsers((prev) => {
        const newMap = new Map(prev);
        if (data.checked) {
          newMap.set(data.value as string, true);
        } else {
          newMap.delete(data.value as string);
        }

        // *** MOVE NAVIGATION LOGIC HERE ***
        const joinUser: string[] = [];
        newMap.forEach((_, key) => {
          // Use the newMap here
          joinUser.push(key);
        });

        navigate(`./${joinUser.join(',')}`, {
          relative: 'route',
          replace: location.pathname.includes('@'),
        });
        return newMap;
      });
    },
    [location.pathname, navigate] // Remove 'selectedUsers' from dependencies
  );

  return {
    list,
    loading,
    error,
    handleOrderByStatus,
    statusCount,
    restrictedCount,
    hasFreeBet,
    handleCheckboxMultiUserChange,
    handleRowClick,
    selectedUserMemo: selectedUsers, // Renamed for consistency, but keeping the return key as-is
    totals,
    gDriveList,
    paidCheck,
    handlePaidCheck
  };
};

export default useUserList;
