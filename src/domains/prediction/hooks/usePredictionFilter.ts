import { useCallback, useEffect, useMemo, useState } from 'react';
import { dayStartOfSundayToSaturdayWeek, ISODateString } from '@PlayAb/shared';
import { PredictionStore } from '../store/PredictionStore';
import { PredictionStatusModel } from '../../../api/rxjs-client/models/custom.models';

const usePredictionFilter = () => {
  const [selectedDay, setSelectedDay] = useState('');
  // Sun-Sat week order.
  const daysOfWeek = useMemo(() => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], []);
  const [listStatus, setListStatus] = useState<PredictionStatusModel>({} as PredictionStatusModel);

  useEffect(() => {
    const listSubs$ = PredictionStore.list$.subscribe((list) => {
      const status = list.reduce((acc, item) => {
        const key = item.data.status;
        if (key) {
          acc[key] = (acc[key] || 0) + 1;
        }
        return acc;
      }, {} as PredictionStatusModel);

      setListStatus(status);
    });
    return () => {
      listSubs$.unsubscribe();
    };
  }, []);

  const handleDayClick = useCallback(
    (day: string) => {
      const getDay = selectedDay === day ? '' : day;
      // Deselecting falls back to today, which the store expects as undefined.
      const dayStartOfWeek = getDay ? dayStartOfSundayToSaturdayWeek(getDay) : undefined;
      setSelectedDay(getDay);
      PredictionStore.reload(dayStartOfWeek);
    },
    [selectedDay]
  );

  return {
    selectedDay,
    handleDayClick,
    daysOfWeek,
    listStatus,
  };
};

export default usePredictionFilter;
